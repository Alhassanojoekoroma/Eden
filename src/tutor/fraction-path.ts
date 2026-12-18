import type { Lesson } from "./board";

export const fractionPath = [
  { id: "maths-fraction-basics", title: "Start from the beginning", detail: "Equal parts, numerator and denominator" },
  { id: "maths-equivalent-fractions", title: "Equivalent fractions", detail: "See why one half equals two quarters" },
  { id: "maths-compare-fractions", title: "Compare fractions", detail: "Find the larger share" },
  { id: "maths-adding-fractions", title: "Add fractions", detail: "Add shares with the same or different denominators" },
];

// A broad request calls for a choice. An explicit saved lesson can open directly.
export function chooseFractionTopic(text: string) {
  return /\bfractions?\b/i.test(text) &&
    !/\b(add(?:ing)?|equivalent|compar(?:e|ing)|basics|equal parts)\b/i.test(text);
}

export const fractionLessons: Lesson[] = [
  {
    id: "maths-fraction-basics", level: "P5", subject: "Mathematics",
    title: "Fractions from the beginning", topic: "Fraction basics",
    keywords: ["fraction basics", "equal parts", "numerator", "denominator", "parts of a whole"],
    steps: [
      {do:"draw", shape:"bar", parts:1, filled:1, say:"Imagine one whole loaf. We want to share it fairly."},
      {do:"draw", shape:"bar", parts:4, filled:1, id:"share", say:"Cut the same loaf into four equal pieces. The shaded piece is one share."},
      {do:"write", text:"1/4  =  one quarter", id:"quarter", ink:"blue", say:"The bottom number, the denominator, counts all four equal pieces. The top number, the numerator, counts the one shaded piece."},
      {do:"mark", target:"quarter", how:"underline", ink:"blue"},
      {do:"ask", id:"bottom", question:"A loaf has 6 equal pieces. Which number goes underneath?", kind:"choice", answers:["six"],
        options:[{id:"one", label:"1", why:"One counts the whole loaf. Count every equal piece in it."},{id:"six",label:"6"}],
        hints:["The denominator counts all the equal pieces.", "Count every piece, even those you do not take."],
        solution:[{do:"draw", shape:"bar", parts:6, filled:1}, {do:"write", text:"1/6  means one of six equal pieces."}],
        explain:"The denominator is six because the whole loaf has six equal pieces."},
      {do:"clear"},
      {do:"draw", shape:"bar", parts:5, filled:2, say:"Try a new loaf. Count all the pieces, then just the shaded ones."},
      {do:"ask", id:"share-name", question:"What fraction is shaded?", kind:"text", answers:["2/5"], placeholder:"Write a fraction",
        hints:["Put the number of shaded pieces on top.", "Count the shaded parts separately from the whole row."],
        solution:[{do:"write",text:"2 shaded out of 5 equal parts"},{do:"write",text:"2/5",ink:"blue"}],
        explain:"Two of five equal pieces are shaded. That is two fifths."},
    ],
  },
  {
    id:"maths-equivalent-fractions", level:"P5", subject:"Mathematics", title:"Equivalent fractions", topic:"Equivalent fractions",
    keywords:["equivalent fractions", "equivalent", "same amount"],
    steps:[
      {do:"draw",shape:"bar",parts:2,filled:1,say:"Shade half of a strip."},
      {do:"draw",shape:"bar",parts:4,filled:2,say:"Split each half in two. Now count the shaded quarters. The shaded length stays the same."},
      {do:"write",id:"equal",text:"1/2  =  2/4",ink:"blue",say:"We doubled both numbers. These fractions are equivalent because they name the same amount."},
      {do:"mark",how:"box",target:"equal",ink:"blue"},
      {do:"ask",id:"sixths",question:"How many sixths make one half?",kind:"text",answers:["3"],placeholder:"Number of sixths",
        hints:["Divide six equal pieces into two equal groups.","How many pieces are in one group?"],
        solution:[{do:"draw",shape:"bar",parts:6,filled:3},{do:"write",text:"1/2  =  3/6"}],explain:"Three out of six equal parts cover half the strip."},
      {do:"ask",id:"thirds",question:"Which fraction equals two thirds?",kind:"choice",answers:["four"],
        options:[{id:"two",label:"2/6",why:"Only the denominator doubled. Double the numerator too."},{id:"four",label:"4/6"},{id:"five",label:"5/6",why:"Double both numbers. What is two times two?"}],
        hints:["Change thirds into sixths by splitting each third in two.", "Multiply the top and bottom by two."],
        solution:[{do:"write",text:"2/3  =  4/6"}],explain:"Two thirds become four sixths when each third is cut in half."},
    ],
  },
  {
    id:"maths-compare-fractions", level:"P5", subject:"Mathematics", title:"Compare fractions", topic:"Comparing fractions",
    keywords:["compare fractions","comparing fractions","compare","larger share"],
    steps:[
      {do:"draw",shape:"bar",parts:3,filled:1,say:"Here is one third of a loaf."},
      {do:"draw",shape:"bar",parts:5,filled:1,say:"Here is one fifth of an equally long loaf. Which shaded piece reaches further?"},
      {do:"write",text:"1/3  >  1/5",id:"greater",ink:"blue",say:"Cutting a whole into more equal pieces makes each one smaller. One third is greater than one fifth."},
      {do:"mark",target:"greater",how:"underline",ink:"blue"},
      {do:"ask",id:"bigger",kind:"choice",question:"Which is the bigger share of the same loaf?",answers:["fourth"],
        options:[{id:"eighth",label:"1/8",why:"Compare strips of the same length. What happens if you split each part again?"},{id:"fourth",label:"1/4"}],
        hints:["Each share is a single piece.", "Would four equal portions or eight equal portions give bigger pieces?"],
        solution:[{do:"draw",shape:"bar",parts:4,filled:1},{do:"draw",shape:"bar",parts:8,filled:1},{do:"write",text:"1/4  >  1/8"}],explain:"One quarter is twice the size of one eighth."},
      {do:"ask",id:"same-size",kind:"choice",question:"Which is larger when all pieces are sevenths?",answers:["five"],
        options:[{id:"five",label:"5/7"},{id:"three",label:"3/7",why:"The pieces are equal in size. Choose more pieces."}],
        hints:["Both denominators are seven, so the pieces are the same size.", "Compare the two top numbers."],
        solution:[{do:"write",text:"5/7  >  3/7"}],explain:"Five pieces cover more than three pieces of the same size."},
    ],
  },
];
