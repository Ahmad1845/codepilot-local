import type { HfTask, TaskPreset } from '../types/hf';

export const TASK_PRESETS: Record<HfTask, TaskPreset> = {
  conversational: {
    task: 'conversational',
    label: 'Conversational / Code Copilot',
    projectTitle: 'CodePilot Developer Assistant',
    projectDescription:
      'Generate code snippets, debug edge cases, write tests, and optimize SQL queries using your fine-tuned Qwen2.5-Coder model.',
    recommendedModel: 'dev-ahmad/codepilot-local-1.5b',
    sampleInputs: [
      {
        title: 'TypeScript Debounce',
        input:
          'Write a generic TypeScript debounce function with proper return types and a cancel() method.',
      },
      {
        title: 'Fix React Effect Race',
        input:
          'How do I prevent stale fetch responses from overwriting state in a React useEffect hook when searchQuery changes rapidly?',
      },
      {
        title: 'PostgreSQL Index Review',
        input:
          'Suggest composite indexes for an orders table queried by (organization_id, created_at DESC) and (status, updated_at).',
      },
    ],
    batchSeed: [
      {
        id: 'CODE-01',
        label: 'Debounce Utility',
        text: 'Write a clean TypeScript debounce(fn, delayMs) helper.',
      },
      {
        id: 'CODE-02',
        label: 'SQL Pagination',
        text: 'Convert OFFSET/LIMIT pagination on an events(created_at, id) table to keyset cursor pagination.',
      },
      {
        id: 'CODE-03',
        label: 'Unit Test Case',
        text: 'Write two Vitest unit tests verifying safe JSON parsing fallback behavior.',
      },
    ],
  },
  'text-classification': {
    task: 'text-classification',
    label: 'Text Classification',
    projectTitle: 'Customer Feedback Triage Desk',
    projectDescription:
      'Route incoming product reviews and support messages by predicted sentiment or label confidence in real time.',
    recommendedModel: 'distilbert/distilbert-base-uncased-finetuned-sst-2-english',
    sampleInputs: [
      {
        title: 'Positive Checkout Experience',
        input:
          'The updated invoice export saved our finance team four hours this week. Setup took less than five minutes and everything reconciled cleanly.',
      },
      {
        title: 'Urgent Billing Frustration',
        input:
          'We were charged twice on renewal and nobody responded to our support ticket for three days. This is blocking our monthly close.',
      },
      {
        title: 'Mixed Feature Feedback',
        input:
          'The mobile sync works reliably now, though filtering large CSV imports still freezes for a few seconds on older browsers.',
      },
    ],
    batchSeed: [
      {
        id: 'TKT-1041',
        label: 'Enterprise Onboarding',
        text: 'Dedicated SSO configuration worked on the first try and our team is already live.',
      },
      {
        id: 'TKT-1042',
        label: 'Checkout Failure',
        text: 'Payment page threw a gateway timeout twice and cancelled my order.',
      },
      {
        id: 'TKT-1043',
        label: 'API Latency Report',
        text: 'Webhook deliveries have been delayed by 12 minutes since this morning.',
      },
      {
        id: 'TKT-1044',
        label: 'Annual Renewal Note',
        text: 'Great reliability all year. Looking forward to expanding seats next quarter.',
      },
    ],
  },
  'zero-shot-classification': {
    task: 'zero-shot-classification',
    label: 'Zero-Shot Classification',
    projectTitle: 'Multi-Queue Ticket Router',
    projectDescription:
      'Assign incoming customer requests to custom operational queues without retraining your model.',
    recommendedModel: 'facebook/bart-large-mnli',
    candidateLabels: ['Billing & Refunds', 'Technical Bug', 'Account Access', 'Feature Request'],
    sampleInputs: [
      {
        title: 'SSO Lockout',
        input:
          'After rotating our Okta certificate, none of our engineers can sign into the staging workspace.',
      },
      {
        title: 'Plan Downgrade Inquiry',
        input:
          'Can you prorate our remaining seats if we switch from the annual Pro plan to Starter next month?',
      },
      {
        title: 'Webhook Retry Request',
        input:
          'It would really help if failed webhook events automatically retried with exponential backoff.',
      },
    ],
    batchSeed: [
      {
        id: 'REQ-201',
        label: 'Invoice Copy',
        text: 'Could you resend our January VAT invoice with our updated tax ID?',
      },
      {
        id: 'REQ-202',
        label: 'Crash on Upload',
        text: 'Uploading a 4MB PNG throws a 500 error in the asset manager.',
      },
      {
        id: 'REQ-203',
        label: 'Role Permissions',
        text: 'We need read-only audit roles for external compliance reviewers.',
      },
      {
        id: 'REQ-204',
        label: 'Password Reset Loop',
        text: 'The magic login link expires immediately when opened on Outlook.',
      },
    ],
  },
  'text-generation': {
    task: 'text-generation',
    label: 'Text Generation',
    projectTitle: 'Code & Docs Completion Engine',
    projectDescription:
      'Continue technical specifications, function implementations, and structured templates directly from a prompt prefix.',
    recommendedModel: 'dev-ahmad/codepilot-local-1.5b',
    sampleInputs: [
      {
        title: 'Release Note Continuation',
        input: 'Changelog v2.4: Added streaming batch exports for CSV reports and reduced cold-start latency by',
      },
      {
        title: 'Incident Postmortem Starter',
        input: 'Root Cause Summary: Between 14:10 and 14:28 UTC, elevated connection pool saturation caused',
      },
    ],
    batchSeed: [
      {
        id: 'GEN-01',
        label: 'API Docs Lead',
        text: 'Authentication: Every request to the /v1/models endpoint must include',
      },
      {
        id: 'GEN-02',
        label: 'Product Tagline',
        text: 'Built for distributed engineering teams who need reliable observability without',
      },
    ],
  },
  summarization: {
    task: 'summarization',
    label: 'Summarization',
    projectTitle: 'Executive Brief Condenser',
    projectDescription:
      'Distill lengthy meeting transcripts, incident reports, and customer threads into scannable briefs.',
    recommendedModel: 'facebook/bart-large-cnn',
    sampleInputs: [
      {
        title: 'Q3 Infrastructure Review',
        input:
          'During the third quarter engineering review, the platform team migrated 42 regional worker nodes from legacy virtual machines onto autoscaling container pools. The transition reduced idle compute spend by 31 percent while maintaining p99 API response times below 180 milliseconds during peak Monday traffic. Two minor deployment rollbacks occurred in August due to mismatched environment variables, prompting the team to add automated schema validation to the CI pipeline before production promotion.',
      },
      {
        title: 'Customer Advisory Transcript',
        input:
          'Sixteen enterprise customers joined our bi-annual product council to evaluate upcoming reporting features. Most participants requested scheduled weekly PDF digests for executive stakeholders who do not log into the dashboard daily. Several healthcare accounts also emphasized stricter audit log retention windows of at least 365 days and native export to S3 buckets with customer-managed encryption keys.',
      },
    ],
    batchSeed: [
      {
        id: 'DOC-01',
        label: 'Migration Memo',
        text: 'Our storage cluster upgrade finished ahead of schedule on Sunday morning. Read throughput increased by 40 percent and zero customer requests were dropped during the failover window.',
      },
      {
        id: 'DOC-02',
        label: 'Security Audit Brief',
        text: 'External penetration testers completed a two-week review of the billing service and authentication endpoints. No critical or high-severity issues were identified, and two low-severity header recommendations were patched immediately.',
      },
    ],
  },
  'token-classification': {
    task: 'token-classification',
    label: 'Token Classification (NER)',
    projectTitle: 'Entity & Compliance Scanner',
    projectDescription:
      'Detect people, organizations, and locations inside unstructured notes and legal memos.',
    recommendedModel: 'dslim/bert-base-NER',
    sampleInputs: [
      {
        title: 'Partnership Announcement',
        input:
          'Elena Rostova at Northstar Logistics signed a distribution agreement with Meridian Freight in Rotterdam on Tuesday.',
      },
      {
        title: 'Support Escalation Note',
        input:
          'Marcus Chen from Acme Robotics reported webhook timeouts from their Frankfurt cluster to AWS Tokyo.',
      },
    ],
    batchSeed: [
      {
        id: 'NER-01',
        label: 'Contract Lead',
        text: 'Sarah Jenkins works at Cobalt Systems in Seattle.',
      },
      {
        id: 'NER-02',
        label: 'Press Wire',
        text: 'European Central Bank officials met in Zurich with representatives from Barclays.',
      },
      {
        id: 'NER-03',
        label: 'Shipping Notice',
        text: 'Cargo routed through Singapore Terminal by Pacific Marine.',
      },
    ],
  },
  'feature-extraction': {
    task: 'feature-extraction',
    label: 'Feature Extraction (Embeddings)',
    projectTitle: 'Semantic Similarity Matcher',
    projectDescription:
      'Compute dense vector embeddings and measure cosine similarity between two documents or search queries.',
    recommendedModel: 'BAAI/bge-small-en-v1.5',
    sampleInputs: [
      {
        title: 'High Semantic Match',
        input: 'How do I reset my two-factor authentication device?',
        secondInput: 'Lost my MFA phone and need to recover account login.',
      },
      {
        title: 'Low Semantic Match',
        input: 'Export monthly billing ledger as CSV',
        secondInput: 'Configure custom Kubernetes horizontal pod autoscaler',
      },
    ],
    batchSeed: [
      {
        id: 'EMB-01',
        label: 'FAQ Query A',
        text: 'How do I invite a new teammate to my organization?',
      },
      {
        id: 'EMB-02',
        label: 'FAQ Query B',
        text: 'Where can I download historical VAT invoices?',
      },
    ],
  },
  'image-classification': {
    task: 'image-classification',
    label: 'Image Classification',
    projectTitle: 'Visual Catalog Classifier',
    projectDescription:
      'Inspect uploaded product images or visual assets and inspect top predicted class probabilities.',
    recommendedModel: 'google/vit-base-patch16-224',
    sampleInputs: [
      {
        title: 'Sample Product Asset',
        input: 'Upload any local PNG/JPEG image or load a generated test sample below.',
      },
    ],
    batchSeed: [],
  },
  'image-to-text': {
    task: 'image-to-text',
    label: 'Image to Text',
    projectTitle: 'Alt-Text & Caption Generator',
    projectDescription:
      'Automatically produce descriptive accessibility alt-text captions for uploaded media.',
    recommendedModel: 'Salesforce/blip-image-captioning-large',
    sampleInputs: [
      {
        title: 'Accessibility Caption Test',
        input: 'Upload any local PNG/JPEG image or load a generated test sample below.',
      },
    ],
    batchSeed: [],
  },
  'text-to-image': {
    task: 'text-to-image',
    label: 'Text to Image',
    projectTitle: 'Visual Concept Generator',
    projectDescription:
      'Render bespoke editorial or product imagery directly from structured text prompts.',
    recommendedModel: 'black-forest-labs/FLUX.1-schnell',
    sampleInputs: [
      {
        title: 'Minimalist Ceramic Vessel',
        input: 'Studio product photography of a matte stoneware espresso cup on brushed concrete, soft natural window lighting, sharp focus',
      },
      {
        title: 'Architectural Atrium',
        input: 'Modern timber and glass architectural studio interior at morning light, calm minimal composition',
      },
    ],
    batchSeed: [],
  },
};

export const QUICK_CONNECT_MODELS: Array<{ id: string; task: HfTask; note: string }> = [
  {
    id: 'dev-ahmad/codepilot-local-1.5b',
    task: 'conversational',
    note: 'Your Model · CodePilot 1.5B',
  },
  {
    id: 'distilbert/distilbert-base-uncased-finetuned-sst-2-english',
    task: 'text-classification',
    note: 'Sentiment Classification',
  },
  {
    id: 'facebook/bart-large-mnli',
    task: 'zero-shot-classification',
    note: 'Zero-Shot Routing',
  },
  {
    id: 'Qwen/Qwen2.5-7B-Instruct',
    task: 'conversational',
    note: 'Instruction Chat LLM',
  },
  {
    id: 'facebook/bart-large-cnn',
    task: 'summarization',
    note: 'News & Brief Summarizer',
  },
  {
    id: 'dslim/bert-base-NER',
    task: 'token-classification',
    note: 'Named Entity Recognition',
  },
  {
    id: 'BAAI/bge-small-en-v1.5',
    task: 'feature-extraction',
    note: 'Sentence Embeddings',
  },
  {
    id: 'google/vit-base-patch16-224',
    task: 'image-classification',
    note: 'Vision Transformer',
  },
];

export function mapPipelineTagToTask(pipelineTag: string | null): HfTask {
  if (!pipelineTag) return 'conversational';
  const normalized = pipelineTag.toLowerCase();
  if (normalized === 'sentiment-analysis' || normalized === 'text-classification') {
    return 'text-classification';
  }
  if (normalized === 'zero-shot-classification') return 'zero-shot-classification';
  if (normalized === 'conversational') return 'conversational';
  if (normalized === 'text-generation' || normalized === 'text2text-generation') {
    return 'conversational';
  }
  if (normalized === 'summarization') return 'summarization';
  if (normalized === 'token-classification') return 'token-classification';
  if (normalized === 'feature-extraction' || normalized === 'sentence-similarity') {
    return 'feature-extraction';
  }
  if (normalized === 'image-classification') return 'image-classification';
  if (normalized === 'image-to-text') return 'image-to-text';
  if (normalized === 'text-to-image') return 'text-to-image';
  return 'conversational';
}

export function extractTopPrediction(task: HfTask, resultData: unknown): { label: string; score: number | null } {
  if (!resultData) return { label: '—', score: null };

  const normalized = Array.isArray(resultData)
    ? Array.isArray(resultData[0])
      ? resultData[0]
      : resultData
    : null;

  if (task === 'text-classification' && normalized && normalized.length > 0) {
    const sorted = [...normalized].sort(
      (a, b) => (Number((b as { score?: number }).score) || 0) - (Number((a as { score?: number }).score) || 0),
    );
    const top = sorted[0] as { label?: string; score?: number };
    return {
      label: String(top.label ?? 'Unknown'),
      score: typeof top.score === 'number' ? top.score : null,
    };
  }

  if (task === 'zero-shot-classification' && typeof resultData === 'object' && resultData !== null) {
    const obj = resultData as { labels?: string[]; scores?: number[] };
    if (Array.isArray(obj.labels) && obj.labels.length > 0) {
      return {
        label: String(obj.labels[0]),
        score: typeof obj.scores?.[0] === 'number' ? obj.scores[0] : null,
      };
    }
  }

  if (task === 'summarization' && normalized && normalized.length > 0) {
    const first = normalized[0] as { summary_text?: string };
    return {
      label: String(first.summary_text ?? 'Summary generated').slice(0, 120),
      score: null,
    };
  }

  if (task === 'token-classification' && normalized) {
    const entities = normalized as Array<{ word?: string; entity_group?: string; entity?: string }>;
    if (entities.length === 0) return { label: 'No entities found', score: null };
    return {
      label: entities
        .slice(0, 3)
        .map((e) => `${e.word ?? ''} (${e.entity_group ?? e.entity ?? ''})`)
        .join(', '),
      score: null,
    };
  }

  if (task === 'text-generation' && normalized && normalized.length > 0) {
    const first = normalized[0] as { generated_text?: string };
    return {
      label: String(first.generated_text ?? '').slice(0, 120) || 'Generated output',
      score: null,
    };
  }

  if (typeof resultData === 'string') {
    return { label: resultData.slice(0, 120), score: null };
  }

  return { label: 'Completed', score: null };
}

export function createSampleCanvasImage(variant: 'watch' | 'geometry'): string {
  const canvas = document.createElement('canvas');
  canvas.width = 448;
  canvas.height = 448;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  ctx.fillStyle = variant === 'watch' ? '#F1F5F9' : '#E2E8F0';
  ctx.fillRect(0, 0, 448, 448);

  if (variant === 'watch') {
    ctx.fillStyle = '#334155';
    ctx.fillRect(184, 48, 80, 352);
    ctx.beginPath();
    ctx.arc(224, 224, 96, 0, Math.PI * 2);
    ctx.fillStyle = '#0F172A';
    ctx.fill();
    ctx.beginPath();
    ctx.arc(224, 224, 82, 0, Math.PI * 2);
    ctx.fillStyle = '#FFFFFF';
    ctx.fill();
    ctx.strokeStyle = '#0F172A';
    ctx.lineWidth = 6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(224, 224);
    ctx.lineTo(224, 164);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(224, 224);
    ctx.lineTo(274, 246);
    ctx.stroke();
    ctx.fillStyle = '#D97706';
    ctx.beginPath();
    ctx.arc(224, 224, 6, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.fillStyle = '#CBD5E1';
    ctx.fillRect(0, 310, 448, 138);
    ctx.strokeStyle = '#1E293B';
    ctx.lineWidth = 14;
    ctx.beginPath();
    ctx.arc(308, 226, 42, -Math.PI / 2, Math.PI / 2);
    ctx.stroke();
    ctx.fillStyle = '#1E293B';
    ctx.fillRect(136, 154, 168, 164);
    ctx.fillStyle = '#F8FAFC';
    ctx.fillRect(148, 166, 144, 140);
    ctx.fillStyle = '#78350F';
    ctx.fillRect(156, 174, 128, 18);
  }

  return canvas.toDataURL('image/png');
}
