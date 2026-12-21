export const spec = "red bicycle|blue canoe",
  method = "clear",
  bad = "10:gold watch|8:green hat",
  good = "10:red bike|12:blue canoe|20:red bicycle and blue canoe";
export const cases = [
  [bad, "10:either the bicycle or the canoe|8:blue canoe", good],
  ["10:red bicycle|12:blue canoe|25:blue canoe and red bicycle"],
];
