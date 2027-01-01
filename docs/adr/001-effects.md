# 001 — Separate Effect orchestration from synchronous sampling

Accepted. Schema decoding, asset I/O, test adapters and CLI programs benefit from replaceable Effect layers. Pose and rule sampling have a tighter allocation and transfer budget. Keep the synchronous interface directly callable. Import engine/services and stage/schema explicitly at integration time. FREEZE uses browser primitives directly and validates its authored plan in the CLI. This permits a game to ship without Effect in the frame loop, at the cost of validating any newly fetched plans or journals at their point of entry.
