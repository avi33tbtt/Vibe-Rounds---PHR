# Phases

| Phase | Build | Done when |
|---|---|---|
| H0 | Skeleton, CI, fake patient API | Runs without the EMR |
| H1 | Invite and sign-in | One test patient joins; a used invite fails |
| H2 | Tasks and entry | A value reaches the EMR once, even if sent twice |
| H3 | History and trends | Matches the EMR's values |
| H4 | Test with the real EMR, deploy | Doctor sees the entry charted |
