/**
 * Level 4: RAG (Retrieval-Augmented Generation)
 * 
 * Provides semantic search and document retrieval over repository documentation,
 * architectural decisions, and error logs using vector embeddings and cosine similarity.
 */

export interface DocChunk {
  id: string;
  title: string;
  content: string;
  category: "architecture" | "docs" | "past_incidents";
  embedding?: number[];
}

export class KnowledgeBaseRAG {
  private chunks: DocChunk[] = [];

  constructor() {
    this.seedRepositoryKnowledge();
  }

  private seedRepositoryKnowledge() {
    this.chunks = [
      {
        id: "doc-1",
        title: "Authentication Token Expiration & Refresh Flow",
        category: "architecture",
        content: `Auth tokens are issued as short-lived JWTs (15 min lifespan).
When an API receives a 401 Unauthorized with code 'TOKEN_EXPIRED', the client must call '/api/v1/auth/refresh'
with the HttpOnly refresh token cookie. If the refresh call fails, the user session must be invalidated immediately.`
      },
      {
        id: "doc-2",
        title: "Database Connection Pool Exhaustion & Retry Logic",
        category: "past_incidents",
        content: `PostgreSQL connection pool max size is set to 20 per pod.
High concurrency spikes without connection timeouts caused pool exhaustion (Error: 'timeout: pool full').
Remediation: All pool clients must use a connection timeout of 5000ms and retry with exponential backoff and jitter.`
      },
      {
        id: "doc-3",
        title: "API Error Handling & Response Schemas",
        category: "docs",
        content: `All REST endpoints must return errors adhering to the standard Problem Details RFC 7807:
{ "type": "https://api.example.com/errors/invalid-input", "title": "Validation Error", "status": 400, "detail": "Field 'email' is invalid." }
Never expose raw stack traces in production responses.`
      },
      {
        id: "doc-4",
        title: "Cache Invalidation Strategy for User Profiles",
        category: "architecture",
        content: `User profiles are cached in Redis with key pattern 'user:{userId}:profile' and TTL 1 hour.
Upon any profile update or role modification, the API MUST publish an invalidation event to Redis PubSub 'cache:invalidation:users'
or delete the key directly to prevent stale authorization data.`
      }
    ];

    // Compute simple normalized frequency embeddings for deterministic semantic matching
    for (const chunk of this.chunks) {
      chunk.embedding = this.computeEmbedding(chunk.content + " " + chunk.title);
    }
  }

  /**
   * Deterministic embedding simulator mapping words into normalized frequency vectors
   */
  private computeEmbedding(text: string): number[] {
    const vocab = ["auth", "token", "refresh", "jwt", "database", "pool", "timeout", "postgres", "api", "error", "cache", "redis", "user", "session"];
    const normalized = text.toLowerCase();
    const vec = vocab.map(word => {
      const regex = new RegExp(`\\b${word}`, "g");
      const count = (normalized.match(regex) || []).length;
      return count;
    });

    // Normalize vector
    const magnitude = Math.sqrt(vec.reduce((sum, val) => sum + val * val, 0)) || 1;
    return vec.map(val => val / magnitude);
  }

  private cosineSimilarity(a: number[], b: number[]): number {
    let dot = 0;
    for (let i = 0; i < a.length; i++) {
      dot += a[i] * b[i];
    }
    return dot;
  }

  /**
   * Performs semantic retrieval given an issue query, returning Top-K most relevant chunks
   */
  public async retrieve(query: string, topK: number = 2): Promise<DocChunk[]> {
    const queryVec = this.computeEmbedding(query);
    const scored = this.chunks.map(chunk => ({
      chunk,
      score: this.cosineSimilarity(queryVec, chunk.embedding || [])
    }));

    // Sort descending by similarity score
    scored.sort((a, b) => b.score - a.score);
    return scored.slice(0, topK).map(s => s.chunk);
  }
}
