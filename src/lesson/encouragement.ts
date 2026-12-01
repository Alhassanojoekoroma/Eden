const cheers = [
  "Excellent work!",
  "You got it!",
  "Great reasoning!",
  "Nicely worked out!",
];
export function encouragement(index: number, finished: boolean) {
  return finished && index > 0
    ? "Well done. Lesson complete!"
    : cheers[index % cheers.length];
}
