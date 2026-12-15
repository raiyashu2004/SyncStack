# SyncStack user guide and demonstration

## Getting in

In production, browse the public home feed or open **Sign in**. Email registration asks for a name, email, password, account type, department and weekly hours. Optional skills use the shared catalog. Confirm age and matching consent. If email verification is enabled, open the link in the originating browser. If the browser session expires, sign in again and complete consent if requested. Google and GitHub open a consent step before the provider redirect.

On the account page, **Browse openings** returns home, **Edit profile** opens your settings and **Sign out** ends this device’s session. In the local demo, the Account menu switches sample identities. Signing out of a demo clears the chosen identity and restores the default demo browsing behavior.

## Student workflow

1. In **Profile**, select suggested skills and set weekly availability. Save changes before leaving. GitHub import reads public repositories and can update your skills and activity. Pausing team suggestions removes you from new candidate searches. It does not withdraw existing applications.
2. In **Openings**, search titles, leads or skills. Combine skills, domain, project type and time filters. Reset clears filters. Saved opening IDs belong to this browser and profile. Clearing site storage removes saves.
3. Select a card’s match percentage to inspect fit. Health is a separate estimate about the project. A young project shows progress toward 90 days. Missing data means at least one measurement is absent. Unavailable means no usable result was received.
4. Open **Apply now**, enter an application note and submit. Check the Applied tab. A pending applicant can select **Withdraw application**, then keep or confirm. Withdrawal is final for that opening. The same applicant cannot reapply. Report a listing from its detail page when needed.
5. Use **Matches** to change the ranking method. The home feed uses a simpler fit calculation, so its percentage can differ. **Basic match** signals reduced functionality while the matching service is offline.
6. In **Team Builder**, select an open role and a team size. **Suggest team** proposes available people and the skills they add. Suggestions do not contact anyone, form a persistent team or commit a person to a role.

## Publishing and reviewing

1. From Account, choose **Post project**. Enter the project description, type, skills and optional HTTPS repository link. For paid projects, include an amount and schedule. Review the proposed terms before applying.
2. Wait for administrator approval. From **All openings & posting**, select an approved project you own, add the role, catalog skills, weekly hours and team size, then submit. Paid projects require paid openings. Non-admin listings go through moderation.
3. Open the role to see applications and recommended candidates. Candidate suggestions and actual applicants are separate. Only a pending application can be accepted or rejected.

## Administrators and evaluators

Administrators review pending projects and openings and resolve or dismiss reports. A moderation decision updates the record and creates a database audit event in hosted mode. The demo uses a local store.

**Evaluate matches** offers a randomized rating exercise and a comparison of four methods. Use 0 for irrelevant, 1 for somewhat relevant and 2 for highly relevant. **Feedback** uses ten usability questions. Avoid personal information in optional free text. The separate health simulator at `/health-monitor` calculates experimental results on supplied measurements without modifying a project.

## Rehearsal with sample accounts

Start with Maya and inspect an opening. Switch to a project owner to submit a project. Switch to the administrator to approve it. Return to the owner to post a role and repeat approval. Apply as another student, return to the owner to review, then verify the student's status. Use a separate opening to rehearse withdrawal. Each demo write changes local data. Start with a disposable checkout for a repeatable demonstration.
