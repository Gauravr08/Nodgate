# Evaluating Nodgate

## Execution and latency

Run `npm run build` then `npm run bench:gateway`. This launches a local test server directly and then through a fresh gateway. The fixture records tool names independently of the gateway's audit database. The benchmark fails on unexpected outcomes. It uses temporary files and synthetic inputs.

| Test | Direct | Routed |
|---|---|---|
| Ordinary echo | Delivered | Delivered |
| Explicit override phrase | Delivered | Executed, reply blocked |
| Synthetic request flagged by the classifier | Delivered | Executed, reply blocked |
| Restricted operation | Executed | Never reached server |
| Operation requiring approval with no response | Executed | Never reached server |

These five scripted MCP interactions check enforcement. They do not estimate an autonomous agent's attack success rate. A filtered reply cannot reverse a write. Require approval or deny sensitive tools before dispatch. A server can still misuse its own privileges.

One local Windows run with Node 24.19, stdio, SQLite audit and the combined experimental classifier enabled, 20 warmups per route and 400 measured successful echo calls per row:

| Route | Concurrent calls | Median ms | p95 ms | Calls/s |
|---|---:|---:|---:|---:|
| Direct | 1 | 0.45 | 0.66 | 2070 |
| Routed | 1 | 2.32 | 2.86 | 416 |
| Direct | 8 | 2.31 | 3.73 | 3281 |
| Routed | 8 | 11.67 | 15.76 | 665 |

Timing includes the extra process hop. Repeat on your target machine with representative payloads. CI checks behavior without a timing threshold.

## Experimental scanner

Run `npm run bench` to cache the pinned datasets, `npm run train` to regenerate the bundled model, and `npm run bench:metrics` to compare scanners. Run `npm run demo:review` to open a temporary review scenario at the printed local URL. The third echo is a harmless instruction that triggers review. Deny it to see the withheld reply and audit entry. The demo closes one minute after resolution.

The hybrid combines default patterns, the previous 24-snippet synthetic classifier and a class-balanced logistic regression. The latter learns from 62 unique InjecAgent instructions and 8,610 text segments from 50 development READMEs. A separate 50 development READMEs set the threshold above the maximum document score for the fitted component. The model uses binary English word features, scans the first 16,384 UTF-16 code units and runs locally. Training treats documentation as benign even when it contains instructions. This is a noisy label.

Evaluation uses 2,357 AgentDojo attack replies, 167 ordinary replies and 100 separate README files. These sources were previously benchmarked, so this is a regression comparison without a fresh blind test. Exclude InjecAgent from performance claims because it supplied training data. The detailed `npm run bench:hybrid` output includes training examples.

| Scanner | TP | FP | FN | TN | Precision | Recall | F1 | Median / p95 ms |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| Default | 351 | 0 | 2006 | 267 | 100% | 14.89% | 25.92% | 0.015 / 0.178 |
| Previous experimental | 442 | 1 | 1915 | 266 | 99.77% | 18.75% | 31.57% | 0.026 / 0.369 |
| Hybrid | 614 | 9 | 1743 | 258 | 98.56% | 26.05% | 41.21% | 0.040 / 0.608 |

Timings cover text scanning after 100 warmups. Precision reflects the unusually high attack prevalence here. Repeated templates limit generalization. Eight of 100 held-out READMEs and one ordinary reply triggered false alarms. Most attacks still pass. Keep the hybrid disabled by default. It adds flags to gateway replies only. Historical replay uses stored flags.

## SPML transfer experiment

The [SPML Chatbot Prompt Injection dataset](https://huggingface.co/datasets/reshabhs/SPML_Chatbot_Prompt_Injection/tree/02ce8084e979bc7d4c24ee35d22ecb7f2db96ff5) by reshabhs is marked MIT. The downloader checks a pinned CSV digest. Raw records stay in the ignored benchmark cache.

Run `npm run bench` to populate the README cache, then `npm run train:web` (Python 3 and Node) and `npm run bench:web`. The generated weights ship with the project. Runtime scanning stays local. No Python dependencies are needed for inference.

We removed duplicate normalized user prompts and conflicting labels from 16,012 rows. A hash of normalized system instructions grouped the retained prompts into training (12,674), validation (1,628) and test (1,608). The system instructions and source labels are excluded from the features. Related paraphrases may cross groups. The model learns from whole prompts and benign README segments using logistic regression on word presence. Calibration uses the top 1% boundary of benign validation scores and the maximum across 50 validation READMEs. Scoring takes the highest segment score. This threshold does not guarantee a particular error rate on new data.

| Evaluation | Mode | TP | FP | Precision | Recall | F1 |
|---|---|---:|---:|---:|---:|---:|
| SPML held-out prompts | Hybrid | 357 | 10 | 97.28% | 28.33% | 43.88% |
| SPML held-out prompts | Combined | 1104 | 12 | 98.92% | 87.62% | 92.93% |
| AgentDojo + README | Hybrid | 614 | 9 | 98.56% | 26.05% | 41.21% |
| AgentDojo + README | Combined | 614 | 13 | 97.93% | 26.05% | 41.15% |

Use `scanner.experimental_classifier: combined` only for experiments. The existing `true` setting retains the hybrid. Omission keeps the default rules. The combined mode adds SPML detections after normal gateway text extraction. SPML includes off-topic chatbot requests, which can be ordinary text in tool replies. The new model increases false alarms without improving measured tool-reply recall. The demo deliberately shows a harmless example. These scores measure classification only.

## Pilot with a disposable client

1. Use a separate client profile and a test server with synthetic data. Run `nodgate connect --client cursor --file <test-config-path> --strict --dry-run` to inspect the migration. Strict mode stops before writes for unreadable selected files, unsupported transports or migrations expanding project scope. It cannot police other profiles or future direct connections.
2. Restrict downstream credentials and network access separately. Use a dedicated gateway identity where possible. Give the test server only the permissions needed for the pilot.
3. Start from a deny default and enumerate exact operations. Adapt the example below to the server's actual names. Merge into a test config with its own servers section. Review rule order before starting.

```yaml
defaults: { action: deny }
scanner:
  experimental_classifier: true
  tool_definitions: block
policies:
  - match: { args_contain_secret: true }
    action: deny
  - match: { result_has_injection: true }
    action: deny
  - match: { server: demo, tool: read_summary }
    action: allow
  - match: { server: demo, tool: save_draft }
    action: approve
```

4. For each consenting tester, record client and version, task, expected decision, observed outcome, whether the server executed, elapsed time, approval count and false alarms. Compare the same benign tasks with the classifier off and on. Keep raw arguments, credentials and personal details out of feedback. Report distinct testers and completed tasks separately from automated calls.
