# Working together

This is an independent registration experiment for a LocalSurfari. Keep it separate from the existing application.

- Pair program in small, agreed milestones. Explain key React, Node.js and Firebase decisions concisely. Use Spring Boot analogies when helpful.
- Wait for approval of the initial plan before scaffolding or installing dependencies. Agree on each next milestone before starting it.
- Test each milestone and share the result before moving on. Flag anything untested.
- Keep the code lightweight. React with Vite and Firebase Auth are proposed. Express is provisional. Defer abstractions until there is a concrete need.
- Simulate OTP delivery and verification locally first. Keep the simulation out of deployed environments. Keep Firebase Admin operations on the server.
- Get explicit approval before introducing any paid service. Leave provider, login, hosting and existing app integration decisions open until discussed.
- Never commit credentials, secrets or service account keys. Use placeholders in examples. Review staged changes for sensitive data before committing.
