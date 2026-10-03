# Migration rollout

Fresh databases: run `npx prisma migrate deploy`, then `npx prisma db seed` to create the required singleton settings row. The baseline reconstructs the schema before the two existing July migrations.

Existing deployments: back up the database and confirm the existing projects, tasks, posts, tags, post_tags, capabilities and site_settings tables and enums match the baseline plus already applied migrations. Inspect `npx prisma migrate status` and `_prisma_migrations`. Do not execute the baseline CREATE statements against an existing schema. Mark only the new baseline as applied with `npx prisma migrate resolve --applied 20260701000000_baseline`, then run `npx prisma migrate deploy`. If July migrations were applied manually without history, verify their column, constraint and index changes before individually resolving them as applied. Never resolve a migration solely to hide a schema mismatch.

The October migration adds nullable case-study content and shared login limits without rewriting existing records. Historical case-study content previously removed by the July migration cannot be recovered automatically. Existing scheduled posts remain scheduled until an administrator explicitly publishes them or returns them to draft; scheduling new posts is disabled until a scheduler exists.
