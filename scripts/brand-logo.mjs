/**
 * BoostRize logo, vector source (client-approved 2026-12-30: whole R in one orange, arrow separated by a gap, dark i-dot).
 * The files in public/brand/ and the favicons are generated from here: npm run brand
 */
export const INK = '#161616';
export const PAPER = '#FAF8F5';
export const ORANGE = '#E85D04';

const BOOST = 'M10 36H122C165 36 190 62 190 98C190 125 178 145 155 157C183 166 200 188 200 215C200 257 170 284 124 284H10ZM59 75V140H105C124 140 137 127 137 107C137 88 124 75 105 75ZM59 177V241H115C136 241 150 229 150 209C150 190 136 177 115 177ZM215.5 192a95 96 0 1 0 190 0a95 96 0 1 0 -190 0ZM260.5 192a50 56 0 1 0 100 0a50 56 0 1 0 -100 0ZM420 192a95 96 0 1 0 190 0a95 96 0 1 0 -190 0ZM466 192a49 56 0 1 0 98 0a49 56 0 1 0 -98 0ZM766 152H718C716 137 708 130 696 130C683 130 673 139 673 151C673 165 684 171 712 178C750 187 769 205 769 237C769 268 744 288 699 288C655 288 626 265 624 229H669C671 243 683 251 699 251C715 251 724 243 724 231C724 219 715 213 690 207C648 197 625 181 625 150C625 118 653 96 697 96C738 96 764 117 766 152ZM803 53H852V100H883V140H849V225C849 238 855 243 868 243H883V284H858C820 284 803 268 803 230V140H780V100H803Z';
const IZE = 'M1145.5 100H1194V284H1145.5ZM1137.7 42a32 32 0 1 0 64 0a32 32 0 1 0 -64 0ZM1226 100H1378V138L1288 240H1380V284H1224V246L1315 140H1226ZM1574 207H1442C1446 233 1462 248 1486 248C1504 248 1516 241 1522 228H1568C1557 265 1528 288 1485 288C1430 288 1393 249 1393 192C1393 135 1430 96 1484 96C1537 96 1574 135 1574 190ZM1442 173H1526C1523 149 1508 135 1485 135C1462 135 1446 149 1442 173Z';
/** R and its arrow, drawn on a 1000-unit grid. */
export const R = 'M215 48H715C910 48 1045 180 1045 365C1045 510 970 625 850 672L1070 993H833L643.9 718L740.6 527.5A175 161 0 0 0 710 208H215ZM575 275L655.4 585L553.8 533.4L320.5 993L100.7 993L379 444.7L277.3 393.1Z';

/** Full logo. ink = letters (INK on light grounds, PAPER on dark grounds). */
export const logoSvg = (ink = INK) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1644 296" role="img" aria-label="BoostRize"><path fill="${ink}" fill-rule="evenodd" d="${BOOST}"/><path fill="${ORANGE}" transform="translate(873.4 0) scale(.28571)" d="${R}"/><path fill="${ink}" fill-rule="evenodd" transform="translate(59.6 0)" d="${IZE}"/></svg>`;

/** Icon: the R on a carbon tile. radius 0 = full-bleed (iOS and Android round it themselves). */
export const iconSvg = (radius = 44) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200"><rect width="200" height="200" rx="${radius}" fill="${INK}"/><path fill="${ORANGE}" transform="translate(15.3 22.3) scale(.1493)" d="${R}"/></svg>`;
