// Shared Anthropic client + a helper for the "structured output via a forced
// final tool call" pattern used by both the research step (web_search +
// record_research_findings) and the draft step (submit_draft). Forcing a
// custom tool call composes cleanly with an open-ended, multi-round
// web_search loop in a way that output_config.format (which constrains the
// final text block) is not documented to.
//
// NOTE: tool/content-block types are intentionally loose (`any`) at the SDK
// boundary below. This project was authored without a local Node/npm
// toolchain to compile-check against, so exact SDK type names for the
// installed @anthropic-ai/sdk version aren't verified here — see README.

import Anthropic from "@anthropic-ai/sdk";

export const anthropic = new Anthropic();

// Highest-quality model available: this pipeline drafts attorney-advertising
// content naming real facilities in connection with real (or claimed)
// lawsuits, so quality/accuracy matter more than latency or cost here.
export const MODEL = "claude-opus-4-8";

export interface StructuredToolCallOptions {
  system: string;
  userMessage: string;
  /** Full tools array — may mix server tools (e.g. web_search) with the one custom "result" tool. */
  tools: any[];
  /** Name of the custom tool whose `.input` we want back as the result. */
  resultToolName: string;
  maxTokens?: number;
  /** How many times to resume on `pause_turn` (long server-tool loops) before giving up. */
  maxResumes?: number;
}

export interface StructuredToolCallResult<T> {
  result: T | null;
  /** True if the model never called the result tool (e.g. answered in plain text instead). */
  missingResult: boolean;
  stopReason: string | null;
}

/**
 * Runs one Anthropic Messages request that may use server tools (like
 * web_search) freely, then must call `resultToolName` exactly once as its
 * final action. Resumes automatically on `pause_turn` (the server-tool loop
 * hit its internal round cap) up to `maxResumes` times. Does not feed a
 * tool_result back for the result tool — we're extracting its input as our
 * answer, not continuing the conversation.
 */
export async function callForStructuredResult<T>(
  opts: StructuredToolCallOptions,
): Promise<StructuredToolCallResult<T>> {
  const maxResumes = opts.maxResumes ?? 3;
  const messages: any[] = [{ role: "user", content: opts.userMessage }];

  let response: any;
  let resumes = 0;

  while (true) {
    const stream = anthropic.messages.stream({
      model: MODEL,
      max_tokens: opts.maxTokens ?? 8000,
      system: opts.system,
      thinking: { type: "adaptive" },
      output_config: { effort: "high" },
      tools: opts.tools,
      messages,
    });
    response = await stream.finalMessage();

    if (response.stop_reason === "pause_turn" && resumes < maxResumes) {
      // Long-running server-tool (web_search) loop hit its internal round
      // cap. Per Anthropic's docs, resend the same paused assistant turn
      // unchanged and the search resumes automatically.
      messages.push({ role: "assistant", content: response.content });
      resumes += 1;
      continue;
    }
    break;
  }

  const resultBlock = (response.content as any[]).find(
    (block) => block.type === "tool_use" && block.name === opts.resultToolName,
  );

  if (!resultBlock) {
    return { result: null, missingResult: true, stopReason: response.stop_reason ?? null };
  }

  return { result: resultBlock.input as T, missingResult: false, stopReason: response.stop_reason ?? null };
}
