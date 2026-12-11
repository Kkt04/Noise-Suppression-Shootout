export interface MethodInfo {
  id: string;
  label: string;
  short: string;
  type: string;
  available: boolean;
  reason: string | null;
}

export interface OverviewData {
  counts: {
    clean_clips: number;
    noise_files: number;
    noisy_recordings: number;
    available_methods: number;
    configured_methods: number;
    metric_rows: number;
    asr_rows: number;
    asr_clips_evaluated: number;
    listening_responses: number;
  };
  snrs_db: number[];
  whisper_model: string;
  asr_backend: string;
  clean_wer: number | null;
  methods: MethodInfo[];
  available_methods: string[];
  skipped_methods: string[];
  pesq_available: boolean;
  noise_categories: string[];
  configured_noise_categories: string[];
  noise_category_note: string | null;
  artifacts_present: Record<string, boolean>;
  summary_preview: Array<{
    method: string;
    snr: number | null;
    n: number | null;
    stoi: number | null;
    sisdr: number | null;
    wer: number | null;
  }>;
}

export interface SummaryRow {
  method: string;
  snr: number;
  n: number;
  stoi: number | null;
  stoi_lo: number | null;
  stoi_hi: number | null;
  sisdr: number | null;
  sisdr_lo: number | null;
  sisdr_hi: number | null;
  pesq: number | null;
  pesq_lo: number | null;
  pesq_hi: number | null;
  wer: number | null;
  wer_lo: number | null;
  wer_hi: number | null;
  cer: number | null;
  cer_lo: number | null;
  cer_hi: number | null;
}

export interface StatsRow {
  snr: number;
  method_a: string;
  method_b: string;
  n: number;
  mean_diff: number | null;
  lo: number | null;
  hi: number | null;
  p_wilcoxon: number | null;
}

export interface CategoryRow {
  method: string;
  noise_category: string;
  stoi: number | null;
  sisdr: number | null;
  wer: number | null;
}

export interface MetricRow {
  method: string;
  clip: string;
  snr: number;
  noise_category: string;
  stoi: number | null;
  sisdr: number | null;
  pesq: number | null;
  wer: number | null;
  cer: number | null;
}

export interface ResultsData {
  summary: SummaryRow[];
  stats: StatsRow[];
  by_category: CategoryRow[];
  rows: MetricRow[];
  clean_wer: number | null;
  clean_wer_n: number;
}

export interface ClipItem {
  clip: string;
  transcript: string;
  noise_file: string;
  noise_category: string;
  snrs: number[];
  has_asr: boolean;
}

export interface DiffToken {
  type: "equal" | "del" | "ins";
  text: string;
}

export interface ClipMethodDetail {
  method: string;
  label: string;
  type: string;
  audio_url: string;
  metrics: {
    stoi: number | null;
    sisdr: number | null;
    pesq: number | null;
  } | null;
  asr: {
    reference: string;
    hypothesis: string;
    wer: number | null;
    cer: number | null;
    diff: DiffToken[];
  } | null;
}

export interface ClipDetailData {
  clip: string;
  snr: number;
  transcript: string;
  noise_file: string;
  noise_category: string;
  gain: number | null;
  methods: ClipMethodDetail[];
}

export interface ListeningSummary {
  total_responses: number;
  unique_raters: number;
  win_rates: Array<{
    method: string;
    win_rate: number;
    wins: number;
    appearances: number;
  }>;
  artifact_counts: Array<{ tag: string; count: number }>;
  stoi_agreement: {
    agree: number;
    total: number;
    rate: number | null;
  };
  recent: Array<Record<string, string>>;
}

export interface FindingsData {
  markdown: string;
  exists: boolean;
  methods: MethodInfo[];
  pesq_available: boolean;
  asr_clips_evaluated: number;
  total_clips: number;
}

export const GLOSSARY: Record<
  string,
  { title: string; simple: string; direction: string }
> = {
  SNR: {
    title: "Signal-to-Noise Ratio (dB)",
    simple:
      "Tells us how loud the human speech is compared to the background noise. Lower SNR (0 dB) means the noise is just as loud as the voice; 20 dB means the voice is much louder.",
    direction: "Higher = cleaner input",
  },
  STOI: {
    title: "Short-Time Objective Intelligibility",
    simple:
      "Measures how understandable the speech sounds on a 0 to 1 scale by comparing the processed recording against the original clean voice.",
    direction: "Higher is better (max 1.0)",
  },
  "SI-SDR": {
    title: "Scale-Invariant Signal-to-Distortion Ratio (dB)",
    simple:
      "Measures how closely the denoised waveform matches the original clean recording in decibels, ignoring simple volume changes.",
    direction: "Higher is better",
  },
  WER: {
    title: "Word Error Rate (%)",
    simple:
      "Measures how many words Whisper gets wrong compared to the human transcript (substitutions, deletions, and insertions).",
    direction: "Lower is better (0% = perfect)",
  },
  PESQ: {
    title: "Perceptual Evaluation of Speech Quality",
    simple:
      "An ITU standard score (roughly -0.5 to 4.5) estimating perceived listening quality. Currently unavailable because the optional pesq C package is not installed.",
    direction: "Higher is better",
  },
};

export const METHOD_COLORS: Record<string, string> = {
  clean: "#181622",
  noisy: "#8C869E",
  noisereduce: "#6B54B8",
  spectral_subtraction: "#375A45",
  rnnoise: "#C25E7A",
  deepfilternet: "#4F7CAC",
};
