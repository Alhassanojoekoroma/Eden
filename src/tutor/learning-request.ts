/** Phrases students use while looking at a question, not commands to navigate EDEN. */
export function learningRequest(raw: string) {
  const text = raw.toLowerCase().replace(/[’‘]/g, "'").replace(/\s+/g, " ").trim();
  const boardMention = /\b(?:study\s*board|white\s*board|worked example|the board)\b/.test(text);
  if (boardMention && !/\b(?:don'?t|do not|not now|no need)\b/.test(text) &&
      (/\b(?:open|show|start|use|see|try|take me|walk me through)\b/.test(text) || /^(?:study\s*board|white\s*board)[.! ]*$/.test(text))) return "board";
  if (/^(?:(?:yes|yeah|sure|okay|ok)(?:[, ]+please)?|open it|show me)[.! ]*$/.test(text)) return "yes";
  if (/^(?:no(?:,? thanks)?|not now|no need|(?:i )?don'?t want (?:the board|it))[.! ]*$/.test(text)) return "no";
  if (/\b(?:back(?: (?:a|one))? step|go back|previous step)\b/.test(text)) return "back";
  if (/\b(?:repeat|say that again|read (?:it|that|this) again|slower|slow down|replay)\b/.test(text)) return "repeat";
  if (/\b(?:next step|what (?:comes|do i do) next|carry on|continue|keep going)\b/.test(text)) return "next";
  if (/\b(?:check (?:this|it|my answer|my work)|(?:my|the) answer (?:right|correct)|(?:i|it) (?:got|is) (?:it )?wrong|(?:i|my answer) was wrong|where (?:did|have) i go(?:ne)? wrong|my mistake)\b/.test(text)) return "check";
  if (/\b(?:what (?:does|is) (?:this|the) question (?:mean|asking)|read (?:me )?(?:the|this) question|what am i (?:finding|looking for))\b/.test(text)) return "question";
  if (/\b(?:stuck|confused|lost|enlighten|explain|clarify|hint|i need help|help me|how do i (?:find|solve|start|begin|get started)|show me|walk me through|step.by.step|don'?t (?:get|know|understand)|do not (?:get|know|understand)|no idea|not sure|can'?t (?:figure|solve|understand)|what (?:do i|should i) do|why)\b/.test(text)) return "coach";
  return "other";
}
