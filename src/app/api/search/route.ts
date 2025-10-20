import { Prisma, PrismaClient } from '@prisma/client'
import { NextRequest, NextResponse } from 'next/server';
import { removeStopwords } from 'stopword';
import lemmatizer from 'wink-lemmatizer';

const prisma = new PrismaClient();

type Query = {
    search: string
}

async function getTokens(query: Query) {
    let search = query['search'].toLowerCase().split(/\W+/);
    const originalTokens = [...search]; // Keep original before stopword removal
    search = removeStopwords(search);
    let tokens = search.map(word =>
        lemmatizer.verb(word) ||
        lemmatizer.noun(word) ||
        lemmatizer.adjective(word) ||
        word
    );
    tokens = tokens.filter(t => t.length > 1);

    const freq: { [key: string]: number } = {};
    tokens.forEach(t => freq[t] = (freq[t] || 0) + 1);
    
    // Generate bigrams from original query for phrase matching
    const bigrams: string[] = [];
    for (let i = 0; i < originalTokens.length - 1; i++) {
        if (originalTokens[i].length > 1 && originalTokens[i + 1].length > 1) {
            bigrams.push(`${originalTokens[i]}_${originalTokens[i + 1]}`);
        }
    }
    
    return {
        uniqueTokens: [...new Set(tokens)],
        termFrequency: freq,
        bigrams: bigrams,
        originalQuery: query.search.toLowerCase()
    };
}

function getTF_IDF(TF: number, DF: number, N: number){
    return (TF * (Math.log(N / DF)));
}

function bm25Score({
  tf,        // frequency of token in doc
  df,        // num of docs containing that tokens
  N,         // total number of documents
  docLen,    // total tokens in that doc
  avgDocLen, // avgNumTokens in every doc
  k = 1.2,   // k constant (reduced from 1.5 for better term saturation)
  b = 0.75   // b constant
}: {
  tf: number,
  df: number,
  N: number,
  docLen: number,
  avgDocLen: number,
  k?: number,
  b?: number
}): number {
  const idf = Math.log(1 + (N - df + 0.5) / (df + 0.5)); // IDF with smoothing
  const numerator = tf * (k + 1);
  const denominator = tf + k * (1 - b + b * (docLen / avgDocLen));
  return idf * (numerator / denominator);
}

// Check if text contains the query phrase (all terms in close proximity)
function calculatePhraseBoost(text: string | null, queryTerms: string[]): number {
    if (!text || queryTerms.length < 2) return 1.0;
    
    const lowerText = text.toLowerCase();
    
    // Check for exact phrase match
    const exactPhrase = queryTerms.join(' ');
    if (lowerText.includes(exactPhrase)) {
        return 2.5; // Strong boost for exact phrase
    }
    
    // Check for terms within close proximity (within 5 words)
    const words = lowerText.split(/\W+/);
    for (let i = 0; i < words.length; i++) {
        if (words[i] === queryTerms[0]) {
            // Found first term, check if other terms are nearby
            const window = words.slice(i, i + 10).join(' ');
            const allTermsPresent = queryTerms.every(term => window.includes(term));
            if (allTermsPresent) {
                return 1.5; // Moderate boost for proximity
            }
        }
    }
    
    return 1.0; // No boost
}

// Calculate field-specific boosts
function calculateFieldBoosts(
    doc: { title: string | null; snippet: string | null; description: string | null },
    queryTerms: string[]
): { titleBoost: number; snippetBoost: number } {
    const titleBoost = calculatePhraseBoost(doc.title, queryTerms);
    const snippetBoost = calculatePhraseBoost(doc.snippet, queryTerms);
    
    return { titleBoost, snippetBoost };
}

export async function POST(request: NextRequest) {
    const query = await request.json() as Query;
    const { uniqueTokens: search_tokens, termFrequency: queryTermFreq, bigrams, originalQuery } = await getTokens(query);

    // Early return if no search tokens
    if (search_tokens.length === 0 && bigrams.length === 0) {
        return NextResponse.json([]);
    }

    // Also search for bigrams if they exist
    const allSearchTokens = [...search_tokens, ...bigrams];

    // Parallel queries for better performance
    const [db_tokens, totalDocs, totalTokenSum] = await Promise.all([
        prisma.token.findMany({
            where: {
                token: { in: allSearchTokens }
            },
            include: {
                docs: {
                    include: {
                        document: {
                            select: {
                                id: true,
                                title: true,
                                snippet: true,
                                description: true,
                                num_tokens: true
                            }
                        }
                    }
                }
            }
        }),
        prisma.document.count(),
        prisma.document.aggregate({
            _sum: {
                num_tokens: true
            }
        })
    ]);

    const avgDocLen = totalTokenSum._sum.num_tokens! / totalDocs;

    // Early return if no tokens found
    if (db_tokens.length === 0) {
        return NextResponse.json([]);
    }

    // Use Map for better performance than object lookup
    const docScoring = new Map<number, number>();
    const docDetails = new Map<number, { title: string | null; snippet: string | null; description: string | null }>();

    // Single pass through all tokens and docs
    for (const item of db_tokens) {
        const docs = item.docs;
        const tokens_length = docs.length;
        const queryBoost = queryTermFreq[item.token] || 1;
        
        // Give extra boost to bigrams (phrase matches)
        const isBigram = item.token.includes('_');
        const bigramBoost = isBigram ? 2.0 : 1.0;

        for (const doc of docs) {
            const docId = doc.documentId;
            
            // Store doc details only once
            if (!docDetails.has(docId)) {
                docDetails.set(docId, {
                    title: doc.document.title,
                    snippet: doc.document.snippet,
                    description: doc.document.description
                });
            }
            
            const bm25 = bm25Score({
                tf: doc.frequency,
                df: tokens_length,
                N: totalDocs,
                docLen: doc.document.num_tokens,
                avgDocLen: avgDocLen
            });
            
            // Update score
            const currentScore = docScoring.get(docId) || 0;
            docScoring.set(docId, currentScore + (bm25 * queryBoost * bigramBoost));
        }
    }
    
    // Apply field-specific boosts in a single pass
    for (const [docId, details] of docDetails) {
        const { titleBoost, snippetBoost } = calculateFieldBoosts(details, search_tokens);
        
        const combinedFieldBoost = Math.max(titleBoost, snippetBoost);
        const currentScore = docScoring.get(docId);
        if (currentScore) {
            docScoring.set(docId, currentScore * combinedFieldBoost);
        }
    }

    // Convert to array and sort - get top 15
    const sorted = Array.from(docScoring.entries())
        .sort((a, b) => b[1] - a[1])
        .slice(0, 15);

    // Early return if no results
    if (sorted.length === 0) {
        return NextResponse.json([]);
    }

    // Fetch only necessary fields from documents
    const docIds = sorted.map(([id]) => id);
    const results = await prisma.document.findMany({
        where: {
            id: { in: docIds }
        },
        select: {
            id: true,
            title: true,
            url: true,
            snippet: true
        }
    });

    // Create a map for O(1) lookup
    const resultsMap = new Map(results.map(doc => [doc.id, doc]));

    // Build response in sorted order
    const response = sorted
        .map(([docId, score]) => {
            const doc = resultsMap.get(docId);
            if (!doc) return null;
            return {
                id: doc.id,
                title: doc.title,
                url: doc.url,
                snippet: doc.snippet,
                score: score
            };
        })
        .filter(Boolean); // Remove any null entries

    return NextResponse.json(response);


}
