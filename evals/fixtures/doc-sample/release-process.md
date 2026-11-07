# Release process

Read when you ship a change to production.

1. Merge the change to `main` and wait for the staging deploy.
2. Check the change on staging.
3. Create a release tag `v<year>.<week>.<n>` on the merged commit.
4. Start the production pipeline from the tag.
5. Post the tag in the team channel.
