1. What kinds of data your system needs
Your project needs four data layers.
A. Knowledge documents for RAG
This is the enterprise knowledge base.
These documents help the system answer questions like:
How does billing work?
How do I fix Slack sync issues?
What does the refund policy say?
How do permissions work?
Examples:
product guides
help center articles
billing policies
API docs
troubleshooting guides
support playbooks
This is the most important layer for grounding.
B. Ticket data for support workflows
This is the operational layer.
These tickets help the system:
summarize issues
classify tickets
route to the correct team
extract structured fields
retrieve similar cases
Examples:
billing complaint
login/access problem
integration failure
feature confusion
performance issue
C. Labels for supervised tasks
This is what makes fine-tuning and evaluation possible.
Examples of labels:
category
urgency
assigned team
escalation needed
resolution type
Without labels, you can still do RAG and prompting, but you cannot properly train and evaluate task models.
D. Optional conversation history / case resolution data
This supports:
memory
similar-ticket retrieval
better summarization
more realistic agent workflows
Examples:
thread of customer + support messages
final resolution notes
internal agent comments
This is useful, but it can come after the first version.

2. What data you should use vs create
This is the key part.
Use a hybrid strategy:
Use public data for:
real support-ticket language
realistic customer issues
initial classification tasks
Create synthetic data for:
FlowDesk-specific documents
internal policies
support playbooks
API docs
ticket labels if missing
tool outputs
realistic internal enterprise context
That is the right balance.
Why?
Because public data gives realism, and synthetic data gives control.

3. Recommended data plan by component
Component 1: RAG knowledge base
Best strategy
Create this yourself.
Why?
Because your fictional company is FlowDesk, so you need docs that match FlowDesk’s product.
You should write around 15 to 25 documents.
Suggested document categories
Product docs
creating a workspace
inviting team members
assigning tasks
creating workflow automation
using analytics dashboard
Permissions docs
admin vs member vs viewer
workspace access rules
sharing restrictions
Billing docs
pricing plans
invoices
billing cycles
cancellation policy
refund policy
Troubleshooting docs
login failure troubleshooting
Slack sync issues
webhook errors
slow dashboard load times
automation not triggering
API/integration docs
API authentication
rate limits
webhook setup
integration configuration
common API errors
Internal support playbooks
ticket escalation rules
incident severity guidelines
refund exception handling
account recovery checklist
response style guide
This will be enough to make the RAG layer feel real.
Component 2: Ticket dataset
Best strategy
Use a mix of:
public support/customer complaint datasets
synthetic FlowDesk-specific tickets
Why mix?
Public datasets give you real user language.
Synthetic tickets let you tie everything to your product.
Your target
Start with:
300 to 500 tickets total
that is enough for v1 and even a small fine-tuning experiment
Split them like this:
150–250 public-inspired tickets
150–250 FlowDesk-specific synthetic tickets
That is plenty.
Component 3: Fine-tuning dataset
Best strategy
Fine-tune for one narrow task only
Best first task:
ticket classification
Why?
simple
measurable
useful
does not require giant datasets
aligns well with support systems
Recommended dataset size
For a practical LoRA experiment:
500 to 1500 examples is a good target
even 300–500 high-quality labeled examples can work for a prototype
At the beginning, do not wait for 5,000 examples. Start smaller.
Component 4: Summarization/evaluation dataset
For summarization and extraction, you do not need huge fine-tuning data initially.
Instead:
create 50–100 evaluation cases
compare prompted model vs tuned model later if needed
This is enough for:
manual review
rubric-based scoring
dashboard metrics

4. Exactly what files you should prepare
Here is the clean dataset structure I recommend.
data/
│
├── knowledge_base/
│   ├── product_docs/
│   ├── billing_policies/
│   ├── troubleshooting/
│   ├── api_docs/
│   └── support_playbooks/
│
├── tickets/
│   ├── raw_public/
│   ├── synthetic_flowdesk/
│   └── merged_clean/
│
├── labels/
│   ├── ticket_categories.csv
│   ├── urgency_labels.csv
│   ├── routing_labels.csv
│   └── escalation_labels.csv
│
├── eval/
│   ├── qa_eval_set.jsonl
│   ├── summarization_eval_set.jsonl
│   ├── routing_eval_set.jsonl
│   └── extraction_eval_set.jsonl
│
└── finetuning/
    ├── classification_train.jsonl
    ├── classification_val.jsonl
    └── classification_test.jsonl

5. What schema your tickets should follow
Make every ticket consistent.
Use something like this:
{
  "ticket_id": "FD-1024",
  "title": "Slack notifications stopped syncing",
  "description": "Our team is not receiving Slack notifications from FlowDesk since yesterday afternoon.",
  "customer_tier": "Business",
  "product_area": "Integrations",
  "messages": [
    {"role": "customer", "text": "Notifications stopped yesterday."},
    {"role": "support", "text": "Can you confirm which Slack workspace is affected?"},
    {"role": "customer", "text": "The main engineering workspace."}
  ],
  "category": "integration_issue",
  "urgency": "medium",
  "assigned_team": "technical_support",
  "escalation_required": false,
  "resolution_summary": "Reconnect integration and refresh webhook token."
}
This schema is strong because it supports:
RAG + similar ticket retrieval
classification
summarization
extraction
routing
memory/context

6. Recommended category taxonomy
Keep the categories limited and clean.
Use 7 top-level categories:
billing_issue
account_access_issue
permissions_issue
technical_issue
integration_api_issue
feature_usage_question
incident_outage_report
That is enough for v1.
Do not create 20 categories too early.

7. Recommended urgency labels
Keep this simple:
low
medium
high
critical

8. Recommended routing labels
Use these teams:
billing_support
customer_support
technical_support
platform_engineering
account_admin_support
That makes routing meaningful.

9. How to actually source the data
Now the practical part.
A. Knowledge base docs
Write them yourself.
Why?
Because FlowDesk is fictional, and these docs need to match its product.
Good approach:
write them in markdown
1–2 pages each
clear headings
realistic language
include some overlapping information across docs
That overlap is actually good for retrieval testing.
B. Public ticket datasets
Use public customer support / helpdesk / complaint text to borrow:
tone
structure
issue phrasing
Then adapt some of those examples into FlowDesk-like tickets.
You do not need to use public datasets raw forever.
The best use is:
study their language
transform them into your domain
preserve realism
C. Synthetic FlowDesk tickets
Create many of these yourself.
This is important because your product is fictional.
You should create tickets across each category:
40–60 billing
40–60 access/permissions
40–60 integrations/API
40–60 technical issues
40–60 feature/how-to
20–30 incident/outage
That gets you into a good range.

10. How much data you need in phase 1 vs later
Phase 1: Enough to build the system
You do not need full scale yet.
Start with:
Knowledge base
12–15 docs
Tickets
100–150 tickets
Labels
category for all tickets
urgency for some tickets
routing for some tickets
Eval set
20 QA cases
20 summarization cases
20 routing cases
This is enough for the first working version.
Phase 2: Enough to make it strong
Expand to:
Knowledge base
20–25 docs
Tickets
300–500 tickets
Fine-tuning
500+ labeled classification examples
Eval sets
50–100 cases per task
This is enough for a solid flagship project.

11. What should be synthetic vs manually labeled
Write manually
the core knowledge documents
support playbooks
category taxonomy
evaluation set
label definitions
Can be semi-synthetic
ticket bodies
ticket threads
resolution summaries
similar cases
internal notes
Must be reviewed manually
training labels
eval labels
final curated dataset
Manual review is important because bad labels ruin fine-tuning.

12. Recommended build order for data
Do not collect everything at once.
Step 1
Define schema first:
document schema
ticket schema
label schema
Step 2
Create initial knowledge base:
12–15 docs
Step 3
Create first ticket batch:
100 tickets
Step 4
Label them:
category
urgency
team
Step 5
Create small eval sets:
QA
summarization
routing
Step 6
Build the system
Step 7
Expand the dataset only when the pipeline works
This is much better than trying to assemble 1,000 examples before you even have the app running.

13. Best first fine-tuning task
I strongly recommend:
Fine-tune for ticket classification
Input:
title
description
maybe short thread
Output:
category
Why this first?
clean objective
easy labeling
easy evaluation
useful in routing workflow
low complexity
Later, if you want a second task:
summarization
or
support response drafting
But classification should come first.