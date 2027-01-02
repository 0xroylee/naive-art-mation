export function variants(art: Record<string, string>) {
  const common = (dye: string) =>
    art['../art/world/packed.sculta'].split('# Headwear')[0].replace('0.98,0.94,0.84', dye)
  art['../art/world/bun.sculta'] =
    common('0.85,0.26,0.24') +
    `
fringe = ink(oval(0,-12,764,185,175,94))
bun = ink(oval(0,91,857,90,91,90))
bindi = rust(oval(0,-169,679,18,14,18))
ring1 = gold(oval(161,-27,566,32,38,46))
ring2 = gold(oval(-161,-27,566,32,38,46))
sash = rust(oval(87,-117,361,89,56,167))
`
  art['../art/world/curls.sculta'] =
    common('0.14,0.58,0.61') +
    `
curl1 = ink(oval(-107,-37,765,100,100,94))
curl2 = ink(oval(-33,-79,792,113,92,92))
curl3 = ink(oval(97,-57,761,110,108,87))
moustache = ink(oval(0,-165,554,84,25,23))
scarf = gold(oval(-101,-131,375,47,45,126))
`
}
