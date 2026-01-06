<div align="center">

# Querry-Berry

**A modern, intelligent search engine built from scratch with Next.js**

[![Next.js](https://img.shields.io/badge/Next.js-15.3-black?style=for-the-badge&logo=next.js)](https://nextjs.org/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.0-blue?style=for-the-badge&logo=typescript)](https://www.typescriptlang.org/)
[![PostgreSQL](https://img.shields.io/badge/PostgreSQL-Database-336791?style=for-the-badge&logo=postgresql)](https://www.postgresql.org/)
[![Prisma](https://img.shields.io/badge/Prisma-ORM-2D3748?style=for-the-badge&logo=prisma)](https://www.prisma.io/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind-CSS-38B2AC?style=for-the-badge&logo=tailwind-css)](https://tailwindcss.com/)

[Features](#-features) • [Getting Started](#-getting-started) • [Architecture](#-architecture) • [API Reference](#-api-reference) • [Contributing](#-contributing)

</div>

---

## Overview

Querry-Berry is a full-stack search engine that demonstrates advanced information retrieval concepts including **BM25 ranking**, **inverted indexing**, **text lemmatization**, and **phrase matching**. Built with a modern tech stack, it provides fast, relevant search results with a sleek, responsive UI.

Unlike simple keyword matching, Querry-Berry implements industry-standard ranking algorithms to deliver results that are contextually relevant and properly weighted.

---

## Features

### Advanced Search Capabilities

- **BM25 Ranking Algorithm** — Industry-standard probabilistic relevance ranking used by Elasticsearch and other major search engines
- **TF-IDF Scoring** — Term frequency-inverse document frequency for intelligent term weighting
- **Inverted Index** — Efficient data structure enabling sub-second query response times
- **Phrase Matching** — Bigram analysis for detecting multi-word phrases with proximity boosting
- **Field Boosting** — Enhanced relevance scoring for matches in titles vs. body content

### Text Processing Pipeline

- **Lemmatization** — Reduces words to their base form (e.g., "running" → "run") using wink-lemmatizer
- **Stopword Removal** — Filters common words (the, is, at, etc.) to focus on meaningful terms
- **Tokenization** — Intelligent word boundary detection and text normalization
- **Query Expansion** — Automatic bigram generation for phrase detection

### Data Management

- **PostgreSQL Database** — Robust, scalable relational database storage
- **Prisma ORM** — Type-safe database access with automatic migrations
- **Document Indexing API** — RESTful endpoint for adding new documents to the index
- **User Management** — Built-in user model with search history tracking

### Modern UI/UX

- **Responsive Design** — Seamless experience across desktop and mobile devices
- **Dark Theme** — Eye-friendly rose-accented dark color scheme
- **Real-time Search** — Instant results with loading states and animations
- **Google-inspired Layout** — Familiar, intuitive search results presentation

---

## Architecture

### Project Structure

```
querry-berry/
├── prisma/
│   ├── schema.prisma          # Database schema definition
│   └── migrations/            # Database migration history
├── public/
│   ├── search_icon.svg        # UI assets
│   └── account_icon.svg
├── src/
│   └── app/
│       ├── page.tsx           # Main search interface
│       ├── layout.tsx         # Root layout with fonts
│       ├── globals.css        # Global styles
│       └── api/
│           ├── search/
│           │   └── route.ts   # Search endpoint with BM25
│           └── documents/
│               └── route.ts   # Document indexing endpoint
├── package.json
└── next.config.ts
```

### Database Schema

```
┌─────────────┐       ┌─────────────────┐       ┌─────────────┐
│  Document   │       │  TokenDocument  │       │    Token    │
├─────────────┤       ├─────────────────┤       ├─────────────┤
│ id          │◄──────│ documentId      │       │ id          │
│ title       │       │ tokenId         │──────►│ token       │
│ description │       │ frequency       │       └─────────────┘
│ url         │       └─────────────────┘
│ snippet     │              ▲
│ datePosted  │              │
│ num_tokens  │     Inverted Index
└─────────────┘     (Many-to-Many)

┌─────────────┐       ┌─────────────────┐
│    User     │       │  SearchHistory  │
├─────────────┤       ├─────────────────┤
│ id          │◄──────│ userId          │
│ email       │       │ query           │
│ passwordHash│       │ searchedAt      │
└─────────────┘       └─────────────────┘
```

### Search Algorithm Flow

```
User Query
    │
    ▼
┌─────────────────────────────────────┐
│         Text Preprocessing          │
│  • Tokenization                     │
│  • Lowercase normalization          │
│  • Stopword removal                 │
│  • Lemmatization (verb/noun/adj)    │
│  • Bigram generation                │
└─────────────────────────────────────┘
    │
    ▼
┌─────────────────────────────────────┐
│          Token Lookup               │
│  • Query inverted index             │
│  • Fetch matching documents         │
│  • Calculate document frequencies   │
└─────────────────────────────────────┘
    │
    ▼
┌─────────────────────────────────────┐
│          BM25 Scoring               │
│  • IDF calculation with smoothing   │
│  • Term frequency saturation        │
│  • Document length normalization    │
│  • Query term boosting              │
└─────────────────────────────────────┘
    │
    ▼
┌─────────────────────────────────────┐
│         Relevance Boosting          │
│  • Phrase proximity matching        │
│  • Title field boost (2.5x)         │
│  • Bigram boost (2.0x)              │
│  • Snippet field boost              │
└─────────────────────────────────────┘
    │
    ▼
┌─────────────────────────────────────┐
│         Result Ranking              │
│  • Sort by final score              │
│  • Limit to top 25 results          │
│  • Return with metadata             │
└─────────────────────────────────────┘
```

---

## 📚 API Reference

### Search Documents

Search the indexed documents using natural language queries.

```http
POST /api/search
Content-Type: application/json

{
  "search": "your search query here"
}
```

**Response:**

```json
[
  {
    "id": 1,
    "title": "Document Title",
    "url": "https://example.com/page",
    "snippet": "A brief excerpt from the document...",
    "score": 12.847
  }
]
```

### Index a Document

Add a new document to the search index.

```http
POST /api/documents
Content-Type: application/json

{
  "document": {
    "title": "Page Title",
    "description": "Meta description",
    "url": "https://example.com/page",
    "snippet": "Text content for indexing...",
    "datePosted": "2025-01-06",
    "num_tokens": 150
  },
  "tokens": [
    { "token": "example", "frequency": 5 },
    { "token": "page", "frequency": 3 }
  ]
}
```

**Response:**

```json
{
  "message": "Success",
  "documentId": 42
}
```

---

## ⚙️ Configuration

### BM25 Parameters

The BM25 algorithm can be tuned by modifying the default parameters in [src/app/api/search/route.ts](src/app/api/search/route.ts):

| Parameter | Default | Description |
|-----------|---------|-------------|
| `k` | 1.2 | Term frequency saturation. Lower values = faster saturation |
| `b` | 0.75 | Document length normalization. 0 = no normalization, 1 = full normalization |

### Boost Multipliers

| Boost Type | Multiplier | Description |
|------------|------------|-------------|
| Exact phrase match | 2.5x | All query terms appear consecutively |
| Proximity match | 1.5x | Query terms within 10 words |
| Bigram match | 2.0x | Two-word phrases from query |

---

## Tech Stack

| Technology | Purpose |
|------------|---------|
| **Next.js 15** | React framework with App Router and Turbopack |
| **TypeScript** | Type-safe JavaScript |
| **PostgreSQL** | Relational database |
| **Prisma** | Type-safe ORM and migrations |
| **Tailwind CSS 4** | Utility-first CSS framework |
| **wink-lemmatizer** | Word lemmatization |
| **stopword** | Stopword removal |

---
