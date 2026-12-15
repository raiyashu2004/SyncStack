# Final Year Report & Usability Testing Guide

## Report Outline (Step 9)

1. **Title & Abstract**: *A Skill-Aware Recommendation Platform for Student Project and Research Collaboration* — concise summary of problem, 4-method comparison, team formation, health scoring, and SUS usability findings.
2. **Problem Statement & Objectives**: Why chat-group recruiting fails (unverified skills, missed openings, imbalanced teams, abandonment).
3. **Related Work & Platform Comparison**: Peerlist, Devpost, Showwcase vs. SyncStack + 10–15 academic papers (Recommender Systems, Team Formation, OSS Survival).
4. **System Design & Architecture**:
   - Next.js + FastAPI + Supabase (`pgvector` + RLS)
   - 9 core database tables + screen-to-table mapping
   - Canonical skill taxonomy (`JS` = `JavaScript`) & privacy safeguards (adult confirmation, consent, anonymized evaluation).
5. **Methods**:
   - Recommendation Engine: Tag Overlap, TF-IDF Cosine, `all-MiniLM-L6-v2` Embeddings, Hybrid Ranking (`w_emb`, `w_skill`, `w_avail`, `w_act` tuned on user split)
   - Greedy Set-Cover Team Formation vs. Top-K & Random Baselines
   - First-90-Day Project Health Score (Simple Rule, Logistic Regression, Random Forest, Gradient Boosted Trees on temporal cohort).
6. **Evaluation & Results**:
   - **Offline/Blind Ranking**: Precision@5 and NDCG@5 table across all 4 methods on held-out users (with honest analysis even if embeddings tie or trail baselines on specific subsets).
   - **Team Formation**: Skill coverage & overlap comparison + mentor ratings.
   - **Health Score**: Precision, Recall, ROC-AUC on later temporal cohort.
   - **Usability**: System Usability Scale (SUS) mean score across 20+ student testers + list of fixed blockers.
7. **Limitations & Ethical Considerations**: Small university sample size, self-reported availability drift, cold-start new projects (<90 days withheld).
8. **Future Work**: Automated GitHub webhook sync, longitudinal team outcome tracking, OpenAlex co-author graph signals.

## Step 8 Usability Testing Task Script (20+ Students)

Ask each participant to complete these 5 tasks without hints while observing blockers:
1. Sign up (or switch to a demo profile) and confirm adult/consent gates.
2. Open `/profile`, add skills (including an alias like `JS` or `Postgres`), and import public GitHub repositories.
3. Browse `/openings`, filter by category/skill, and apply to one opening.
4. Visit `/recommendations` and `/evaluate` (Blind Rating Session) to rate 6+ recommended openings (`0`, `1`, or `2`).
5. Complete the 10-question form at `/sus` and note any confusing labels or blockers.
