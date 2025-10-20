import { PrismaClient } from '@prisma/client'
import { NextRequest, NextResponse } from 'next/server';

const prisma = new PrismaClient()

type Payload = {
  document: {
    title?: string | null;
    description?: string | null;
    url: string;
    datePosted?: string | null;
    snippet?: string | null;
    num_tokens: number;
  };
  tokens: { token: string; frequency: number }[];
};

export async function POST(request: NextRequest) {
  try {
    const { document, tokens } = await request.json() as Payload;

    // Validate required fields
    if (!document.url || tokens.length === 0) {
      return NextResponse.json({ error: 'URL and tokens are required' }, { status: 400 });
    }

    // Use transaction for atomicity and better performance
    const result = await prisma.$transaction(async (tx) => {
      // Create the Document
      const createdDocument = await tx.document.create({
        data: {
          title: document.title ?? null,
          description: document.description ?? null,
          url: document.url,
          datePosted: document.datePosted ?? null,
          snippet: document.snippet ?? null,
          num_tokens: document.num_tokens,
        },
      });

      // Get all unique token strings
      const uniqueTokens = [...new Set(tokens.map(t => t.token))];

      // Fetch existing tokens in one query
      const existingTokens = await tx.token.findMany({
        where: { token: { in: uniqueTokens } },
        select: { id: true, token: true }
      });

      const existingTokenMap = new Map(existingTokens.map(t => [t.token, t.id]));

      // Find tokens that need to be created
      const tokensToCreate = uniqueTokens.filter(token => !existingTokenMap.has(token));

      // Bulk create new tokens if any
      if (tokensToCreate.length > 0) {
        await tx.token.createMany({
          data: tokensToCreate.map(token => ({ token })),
          skipDuplicates: true
        });

        // Fetch the newly created tokens
        const newTokens = await tx.token.findMany({
          where: { token: { in: tokensToCreate } },
          select: { id: true, token: true }
        });

        // Add to map
        newTokens.forEach(t => existingTokenMap.set(t.token, t.id));
      }

      // Build TokenDocument data
      const tokenDocumentData = tokens.map(({ token, frequency }) => {
        const tokenId = existingTokenMap.get(token);
        if (!tokenId) {
          throw new Error(`Token "${token}" not found after creation`);
        }
        return {
          tokenId,
          documentId: createdDocument.id,
          frequency,
        };
      });

      // Bulk create TokenDocument records
      await tx.tokenDocument.createMany({
        data: tokenDocumentData,
        skipDuplicates: true,
      });

      return createdDocument.id;
    });

    return NextResponse.json({ message: 'Success', documentId: result }, { status: 201 });

  } catch (error) {
    console.error('[POST /api/documents] Error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}