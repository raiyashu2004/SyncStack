# Synopsis & Literature Review

## Core Project Statement (Two-Sentence Hypothesis)

SyncStack investigates whether a **hybrid skill-aware recommender** combining dense sentence embeddings (`all-MiniLM-L6-v2`), canonicalized skill overlap, availability, and past activity outperforms keyword baselines (Tag Overlap and TF-IDF) on student project and research matching as measured by **Precision@5** and **NDCG@5**. In addition, it evaluates whether a **greedy set-cover team formation algorithm** increases project skill coverage compared to random and top-individual selection, and whether first-90-day GitHub activity predicts 6-month project abandonment.

## Foundational Literature Review (Verified Starter Set)

| Paper | Domain | Data / Setting | Method | Metric | Key Limitation / Gap for SyncStack |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Reimers & Gurevych (2019)** — *Sentence-BERT: Sentence Embeddings using Siamese BERT-Networks* (EMNLP / arXiv:1908.10084) | Semantic Embeddings | STS & NLI sentence pairs | Siamese/triplet BERT networks producing cosine-comparable sentence vectors | Spearman correlation, cosine STS accuracy | Pure text similarity ignores structured availability, verified skills, and team constraints. |
| **Järvelin & Kekäläinen (2002)** — *Cumulated Gain-based Evaluation of IR Techniques* (ACM TOIS) | Ranking Evaluation | Graded relevance IR test collections | Discounted Cumulative Gain (DCG) & Normalized DCG (NDCG) | NDCG@K with logarithmic rank discount | Measures ranking utility only; requires pairing with usability (SUS) for user adoption. |
| **Lappas, Liu & Terzi (2009)** — *Finding a Team of Experts in Social Networks* (ACM KDD) | Team Formation | DBLP co-authorship graph | NP-hard skill-cover + communication cost (diameter / Steiner tree heuristics) | Skill coverage, subgraph communication cost | Assumes a static pre-existing social graph; student teams often lack prior ties. |
| **Coelho & Valente (2017)** — *Why Modern Open Source Projects Fail* (ESEC/FSE) | Project Survival | GitHub repositories | Empirical mining of commit inactivity & maintainer surveys | Abandonment rate, inactivity thresholds | Uses 1-year inactivity post-hoc; student collaboration needs early 90-day risk signals. |
| **Brooke (1996)** — *SUS: A Quick and Dirty Usability Scale* (Usability Evaluation in Industry) | Usability Testing | Interactive systems | 10-item alternating 5-point Likert scale | 0–100 SUS score | Subjective perception only; must be paired with task completion logs and blocker notes. |

> **Next Step for Report Expansion:** Add 5–10 additional recent papers from Google Scholar / OpenAlex covering academic collaborator recommendation, cold-start hybrid recommenders, and GitHub Archive survival prediction.
