// Original pixel art. Each row is one sprite pixel tall. Keep the hard edges on Retina screens.
const ink: Record<string, string> = {
  k: "#130e2c",
  n: "#282048",
  p: "#644294",
  r: "#fd4166",
  R: "#b31654",
  y: "#ffb42e",
  w: "#fffaf2",
  t: "#5ff6ee",
  b: "#4297ed",
  c: "#b6dcfa",
  f: "#ffa35b",
  s: "#c65845",
  u: "#ffda89",
  d: "#754053",
  h: "#492957",
  v: "#e7bcff",
  a: "#198bb5",
};
function sprite(rows: string[]) {
  const c = document.createElement("canvas");
  c.width = Math.max(...rows.map((s) => s.length));
  c.height = rows.length;
  const g = c.getContext("2d")!;
  rows.forEach((row, y) =>
    [...row].forEach((pixel, x) => {
      if (ink[pixel]) {
        g.fillStyle = ink[pixel];
        g.fillRect(x, y, 1, 1);
      }
    }),
  );
  return c;
}

export function artwork() {
  const head = [
    "......kkkkkk.kk",
    "...kkknnphhnknk",
    "..knpphhhnnhhnkk",
    ".khhhnnnnnhnhnnnk",
    "..knnnnnnnnnnnnkk",
    ".knnrrrrrryyyrrrk",
    "knnRRnnnkkkkkkkkkk",
    ".kkknfsukwtkktkttk",
    "..knfsffkbbkkbkbkk",
    "..knnsfffkkffkkffk",
    "...kksffuffuffffk",
    ".....kssffuukkuk",
    ".....kssffffffk",
    ".....ksfskkkkk",
  ];
  const body = [
    "........kwwwwck",
    ".......kucwwwctk",
    ".....kkfskcwwwck....kk",
    "...kkffskkcwwwckk..kufk",
    ".kkufssk.kccwwwkffkffk",
    "kfffkkk..ktttttkkfffk",
    ".kkk....krrrrrrrk.kk",
    ".......krrrRkryyrk",
    ".......krrRkkkryrrk",
    "......kkskk...kkffk",
    ".....kfsk......kffk",
    "....kffk........kffk",
    "....ksfk........ksfkk",
    "...kffffk.......kffffk",
    "...kkkkkk.......kkkkkk",
  ];
  const rider = sprite([...head.map((a) => "....." + a), ...body]);
  const crouch = sprite([
    "............kkkkkkk",
    "..........kkppnhhhnkk",
    ".........khhnnnnnnnhhk",
    "........knnnnnnnnnnnnk",
    ".......knnrrryyyyyrrrk",
    "........knnfskkkkkkkkkk",
    "......kkknffukwtkktkttk",
    "....kkwwwkffukbbkkbkbkk",
    "...kcwwwssksffkkffkkfk",
    "..kcttfskkksffuufffk",
    ".krrrrkffk.kksskkuk",
    ".kryrrkkffkk.kkkkk",
    "..krrkffkfffkfffk",
    "...kksskkkffkkffk",
    "....kffkk.kk.ksfkk",
    "....kffffk...kffffk",
    "....kkkkkk...kkkkkk",
  ]);
  const board = sprite([
    "...............................kkk",
    "kkk.........................kkkwwk",
    "ktwkkkkkkkkkkkkkkkkkkkkkkkkkwwyyk",
    ".ktwwwwwwwwwwwwwwwwwwwwwwwyyyrkk",
    "..kattttttttttttttttttttyrrrkk",
    "...kkbbbbbbbbbbbbbbbbbbkkkkk",
    ".....kkkkkkkkkkkkkkkkkk",
  ]);
  const birds = [
    [
      "..............kkkkk",
      ".............kwwwck",
      "............kwwwck",
      "...........kwwcck",
      "..........kwwcck",
      ".........kwwcck",
      ".....kkkkwwcck......kk",
      "....kwwwwwwwwkkkkkkkwk",
      "...kwkwwwwwcccccccwck",
      ".kkwwwwwwwwwwcccccak",
      "kyyywwwwwwwwwwccaak",
      ".kkkcccccccccaakkk",
      "....kkkkkkkkkkk",
    ],
    [
      ".....kkkkkk",
      "....kwwwwwwkkkk....kk",
      "...kwkwwwwwwwwwkkkkwk",
      ".kkwwwwwwcccccccccck",
      "kyyywwwcwwwwwwwccaak",
      ".kkkccccccwwwwwwwwck",
      "....kkkkkaaccccccccak",
      ".........kkkkkkkkkkkk",
    ],
    [
      ".....kkkkkk",
      "....kwwwwwwkkkk...kkk",
      "...kwkwwwwwwwwwkkkwwk",
      ".kkwwwwwwwwwwcccccck",
      "kyyywwwwwwwwwwccaak",
      ".kkkcccccwwwwwwkkk",
      "....kkkkkacwwwwk",
      ".........kacwwwk",
      "..........kaccwwk",
      "...........kaccwk",
      "............kack",
      ".............kk",
    ],
  ].map(sprite);
  return { rider, crouch, board, birds };
}
export type Art = ReturnType<typeof artwork>;
