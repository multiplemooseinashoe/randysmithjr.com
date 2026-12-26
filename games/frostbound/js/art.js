// All of the pixel art, drawn for this game as text. Each letter is a colour.
export const COLORS = {
    k: '#141d31', // outline
    a: '#cfd3d6', // white fur in shadow
    C: '#ecb650', // cheetah
    D: '#b9802f',
    M: '#92674b', // moose
    N: '#6b4635',
    U: '#c69d79',
    J: '#cd8344', // bison calf
    j: '#985a2e',
    X: '#9a7bbb', // bat
    x: '#62497f',
    A: '#c08a6c', // kangaroo
    E: '#7f5247',
    I: '#f0dcc0',
    w: '#f3f8fa', // snow white
    f: '#a4dcee', // frost blue
    b: '#579fc7', // princess blue
    d: '#2f6490', // deep blue
    s: '#6689ab', // ice shadow
    g: '#e3cd92', // crown gold
    y: '#b98a45', // gold shadow
    p: '#f3c9a9', // skin
    q: '#d9987c', // skin shadow
    n: '#4a2f4f', // dark plum hair
    m: '#6d4569', // hair light
    r: '#d2555f', // berry red
    R: '#97394a',
    P: '#25313f', // penguin
    Q: '#465a6e',
    T: '#5f9088', // troll
    t: '#3c625f',
    u: '#96c0ac',
    c: '#eadfc4', // horn
    W: '#a8705c', // walrus
    L: '#7c4d45',
    l: '#d3a68c',
    B: '#a26d42', // bear cub
    e: '#74492f',
    F: '#dfe9f1', // arctic wolf
    h: '#9db1c6',
    i: '#5f7896',
    v: '#cbb0f0', // ice sprite
    V: '#8a6bc8',
    o: '#7a5140', // wood
    O: '#54362f',
    z: '#a3714f',
    G: '#3b7072', // pine
    H: '#28535c',
};
const BODY = [
    '......g..g..g.......',
    '......gg.g.gg.......',
    '......gygrgyg.......',
    '.....bffffffff......',
    '....bffffffffff.....',
    '...bbffnnnnnnff.....',
    '...bbfnnmppppnf.....',
    '...bbfnnpppppp......',
    '...bbfnnpkppkp......',
    '...bbfnnpkppkp......',
    '...dbbnnqpppqp......',
    '....dbbnnpppp.......',
    '....ddwwwwwww.......',
    '...bbbbwwgwwb.......',
    '..bbbbffwwwff.......',
    '..bbbdffwwwff.......',
    '..bbddsggggys.......',
    '.bbbddffwwwff.......',
    '.bbbddffwwwwff......',
    '.bbdddffwwwwff......',
    '..bd.sffwwwwffs.....',
];
/** The reward for finding every snowflake, in place of the gold crown. */
const BODY_FROST = ['.....w..w..w..w.....', '......wfwvwfw.......', '......vfwVwfv.......', ...BODY.slice(3)];
const LEGS = {
    stand: ['......dd..dd........', '......dd..dd........', '......nnn.nnn.......'],
    run1: ['.....dd...ddd.......', '...ddd......dd......', '...nn.......nnn.....'],
    run2: ['.....ddd..dd........', '....nnd...dd........', '....n.....nnn.......'],
    run3: ['.......dddd.........', '.......dddd.........', '.......nnnnn........'],
    jump: ['.....ddd..ddd.......', '....ddd....nnn......', '....nn..............'],
    fall: ['.....dd....dd.......', '....dd.....dd.......', '....nnn....nnn......'],
};
/** The cape streaming out behind her. */
const CAPE = {
    run: ['..bb................', '.bbbb...............', 'bbbbd...............', 'bbbdd...............', 'bbdd................', '.dd.................'],
    jump: ['....................', '.bb.................', '.bbb................', 'bbbb................', 'bbbd................', 'bbdd................', 'bbd.................', '.d..................'],
    fall: ['bb..................', 'bbbb................', 'bbbbb...............', '.bbdd...............', '..dd................'],
};
/** Wand arm: held up at rest, straight out when casting. */
const ARM = {
    rest: { at: [12, 8], grid: ['...g...', '..ggg..', '.ggwgg.', '..ggg..', '...o...', '...o...', 'bb.o...', 'bfpp...', '...o...', '...o...'] },
    cast: { at: [11, 11], grid: ['.........g..', '........ggg.', 'bfffpoooggwgg', '.bb.....ggg.', '.........g..'] },
    up: { at: [12, 3], grid: ['...g...', '..ggg..', '.ggwgg.', '..ggg..', '...o...', '...o...', '...o...', '..pp...', '.ff....', 'bf.....', 'b......'] },
    down: { at: [11, 14], grid: ['bfp....', '.po....', '..o....', '..o....', '.ggg...', 'ggwgg..', '.ggg...', '..g....'] },
};
function stamp(w, h, ...parts) {
    const out = Array.from({ length: h }, () => Array(w).fill('.'));
    for (const [grid, ox, oy] of parts)
        grid.forEach((row, y) => {
            for (let x = 0; x < row.length; x++)
                if (row[x] !== '.' && out[y + oy]?.[x + ox] !== undefined)
                    out[y + oy][x + ox] = row[x];
        });
    return out.map((r) => r.join(''));
}
function princess(legs, arm, cape, bob = 0, body = BODY) {
    const a = ARM[arm];
    const parts = [];
    if (cape)
        parts.push([CAPE[cape], 1, 14 + bob]);
    parts.push([LEGS[legs], 3, 22], [body, 3, 1 + bob], [a.grid, 3 + a.at[0], 1 + a.at[1] + bob]);
    return stamp(28, 25, ...parts);
}
const PENGUIN_TOP = [
    '.....PPPPPP.....',
    '....PQPPPPPP....',
    '....PPPPwwPww...',
    '...PPPPwwwwww...',
    '...PPPPwkwwkw...',
    '...PPPPwkwwkw...',
    '...PPPPwwggggg..',
    '....PPPPwwyyy...',
    '..rrrrrrrrrrr...',
    '..RrPPwwwwww....',
    '..rrPPwwwwwww...',
    '.PRrPPwwwwwww...',
    '.PPPPPwwwwwww...',
    '..PPPPwwwwwwf...',
    '...PPPPwwwff....',
];
const PENGUIN_SLIDE = [
    '........rr........',
    '......PPPrrPPPP...',
    '...PPPPPPrrPPPPP..',
    '..PPQQPPPrrPwwwww.',
    'g.PPPPPPPrrPwkwkw.',
    'ggPPPPPPPrrwwkwkw.',
    'ggPPPwwwwrrwwwgggg',
    '.gPwwwwwwrrwwwwyy.',
    '..fwwwwwwwwwwwwf..',
    '....fffffffffff...',
];
const TROLL = [
    '...c...........c......',
    '..cc..wwwwww...cc.....',
    '..ccwwwwwwwwwwcc......',
    '...ccwwTwwwTwwc.......',
    '....tTTTTTTTTTTt......',
    '....tTTTTTTTTTTT......',
    '...ttTTkkTTTTkkT......',
    '...ttTTwkTTTTwkT......',
    '...ttTTwkTuuuwkT......',
    '..tttTTTTuuuuuTT......',
    '..ttTTTTTuuuuuTT......',
    '..ttTTTwTTTTTTwTT.....',
    '.tttTTTwkkkkkkwTTT....',
    '.tuTTTTTTTTTTTTTTuT...',
    'ttTTTtTTTuuuuTTTtTTT..',
    'ttTTttTTuuuuuuTTttTT..',
    'ttTttTTTuuuuuuTTTtTT..',
    'cTT.tTTTTuuuuTTTT.TTc.',
    '.cc.ttTTTTTTTTTTt.cc..',
];
const TROLL_LEGS = [
    ['....ttTTT..tTTTt......', '....tTTTt..tTTTt......', '...ccccc..ccccc.......'],
    ['...ttTTT....tTTTt.....', '..tTTTt......tTTTt....', '..cccc.......ccccc....'],
];
/** Drawn in two pieces, so it can rear up and lie flat. */
const WALRUS_HEAD = [
    '..WWWWWW...',
    '.WWWWWWWW..',
    'WWWWWWWWWW.',
    'WWWkWWWkWW.',
    'WWWkWWWkWW.',
    'LWlllkklllW',
    'LWllllllll.',
    'LWlklllklk.',
    'LWllwllwll.',
    '.LLwwLLww..',
    '...ww..ww..',
    '...ww..ww..',
    '...w...w...',
];
const WALRUS_BODY = [
    '........WWWWWWWW......',
    '.....WWWWWWWWWWWWW....',
    '...WWWWWWWWWWWWWWWW...',
    '..WWWWWWWWWWWWWWWWWW..',
    '.WWWWWWWWWWWWWWWWWWW..',
    '.WWWWWWWWWWWWWWWWWWW..',
    'LLWWWWWWWWWWWWWWWWWW..',
    'LLLWWWWWWWWWWWWWWWWL..',
    '.LLLLLLWWWWWWWWWWLL...',
];
const WALRUS_FEET = [['LLL.........LLLL......', 'NNN.........NNNNN.....'], ['.LLL.......LLLL.......', '.NNN......NNNNN.......']];
/** The chest that shows when it rears up. */
const WALRUS_CHEST = ['WWWWWWWWW', 'WWWWWWWWW', 'WWWWWWWWW', 'WWWWWWWWW', 'WWWWWWWWW', 'WWWWWWWWW', 'WWWWWWWWW'];
/** An arctic wolf: head and neck, body, brush of a tail, and legs for each pose. */
const WOLF_HEAD = ['..i..i....', '..Fi.Fi...', '..FFFFFF..', '.hFFFFFFF.', 'hFFkFFkFF.', 'hFFkFFkFFF', 'hhFFFwwwkk', 'hhhFFwwww.', 'hhhhFFww..', '.hhFFF....'];
const WOLF_BODY = ['...hhhhhhhhhh...', '.hhhFFFFFFFFhh..', '.hhFFFFFFFFFFFh.', '.hFFFFFFFFFFFFFh', '.FFFFFFFFFFFFFFF', '.FFFFwwwwwwFFFFF', '..FFwwwwwwwwFFF.'];
const WOLF_TAIL = { low: ['...hh', '..hFF', '.hFF.', 'hFF..', 'FF...', 'w....'], out: ['ww......', '.FFFhh..', '..FFFFhh'] };
const WOLF_LEGS = {
    a: ['..hFF.....hFF...', '..hFF.....hFF...', '..hF.......FF...', '..kk.......kk...'],
    b: ['.hFF.....hFFF...', '.hF......F..FF..', 'hF......FF...F..', 'kk......kk...kk.'],
    leap: ['.hFF........FFF.', 'hFF...........FF', 'kk............kk'],
    low: ['.hhFFF..hhFFFFF.', '.kkk.....kkkk...'],
};
function wolf(pose) {
    if (pose === 'low')
        return stamp(28, 17, [WOLF_TAIL.out, 0, 6], [WOLF_BODY, 4, 8], [WOLF_LEGS.low, 4, 15], [WOLF_HEAD, 17, 6]);
    if (pose === 'leap')
        return stamp(30, 17, [WOLF_TAIL.out, 0, 5], [WOLF_BODY, 5, 6], [WOLF_LEGS.leap, 5, 13], [WOLF_HEAD, 19, 1]);
    return stamp(28, 17, [WOLF_TAIL.low, 0, 7], [WOLF_BODY, 3, 6], [WOLF_LEGS[pose], 3, 13], [WOLF_HEAD, 16, 0]);
}
/** A snowy owl, seen from the front with its wings to either side. */
const OWL_BODY = ['...wwwwwwww...', '..wwwwwwwwww..', '..wgggwwgggw..', '..wgkgwwgkgw..', '..wgggyygggw..', '..wwwwyywwww..', '..wawwwwwwaw..', '..wwwawwawww..', '..wawwawwwaw..', '..swwwwwwwws..', '...swwwwwws...', '....yy..yy....'];
const OWL_WINGS = {
    up: ['.w........', '.ww.......', '.www......', '.awww.....', '.wawwww...', '..wwawww..', '..swwwwww.', '...sswwww.'],
    down: ['.....wwww.', '...wwwwww.', '..wwawwww.', '.wwwwwaw..', '.wawwww...', '.wwwas....', '.was......', '.s........'],
    dive: ['ww........', 'swwww.....', '.sawwwww..', '..swwawww.', '...ssswww.'],
};
const OWL_AT = { up: 0, down: 5, dive: 3 };
function owl(wings) {
    const left = OWL_WINGS[wings];
    const right = left.map((r) => [...r].reverse().join(''));
    return stamp(30, 16, [left, 0, OWL_AT[wings]], [right, 20, OWL_AT[wings]], [OWL_BODY, 8, 3]);
}
/** A hedgehog with frost on its spines, and curled into a ball two ways up. */
const HEDGEHOG = ['....w..w..w......', '..w.MM.MM.MMw....', '...MMNMMNMMNM....', 'w.MNMMNMMNMMMU...', '.MMMMNMMNMMMUUU..', 'wMNMMMMMMMNUUkUU.', '.MMMNMMNMMMUUkUUk', 'wNMMMMMMMMUUqUUU.', '.MMNMMNMMUUUUUU..', '..UUUUUUUUUUU....'];
const HEDGEHOG_FEET = [['...qq.....qq.....'], ['....qq...qq......']];
const HEDGEHOG_BALL = ['...w..w..w...', '.w.MMNMMNM.w.', '..MMMMMMMMM..', 'wMNMMNMMNMMMw', '.MMMMMMMMMMM.', 'wMMNMUUUMNMMw', '.NMMUUqUUMMN.', 'wMMMMUUUMMMMw', '.MMNMMMMMNMM.', 'wMMMMNMMNMMMw', '..MNMMMMMMN..', '.w.MMNMMNM.w.', '...w..w..w...'];
const HEDGEHOG_ROLL = ['..w..w..w....', '....MMMMM..w.', 'w.MNMMNMMNM..', '..MMMMMMMMM.w', '.MMNMMNMMNMM.', 'wMMMMMMMMMMMw', '.MNMMNMMUUMM.', 'wMMMMMMUUqUMw', '.MMNMMNMUUMM.', '..MMMMMMMMM..', 'w.NMMNMMNMM.w', '...MMMMMMM...', '..w..w..w..w.'];
const BEAR = [
    '............eB....Be..',
    '...........eqBBBBBBqB.',
    '...........BBBBBBBBBB.',
    '..........BBBBBBBBBBBB',
    '..........BBBkBBBBkBBB',
    '....BBBBBBBBBkBwwBkBBB',
    '..BBBBBBBBBBqBwkkwBqBB',
    '.BBBBBBBBBBBBBwwwwBBB.',
    'BBBBBBBBBBBBBBBwwBBB..',
    'eBBBBBBBBBBBeeeeeee...',
    'eBBBBBBBBBBBBBBBBB....',
    'eeBBBBBBBBBBBBBBBe....',
    '.eeBBBBBBBBBBBBBBe....',
];
const BEAR_LEGS = [
    ['.eBBBe.....eBBBe......', '.kBkBk.....kBkBk......'],
    ['..eBBBe...eBBBe.......', '...kBkBk.kBkBk........'],
];
/** Up on its back legs, about to rush. */
const BEAR_UP = [
    '.......eB....Be.......',
    '......eqBBBBBBqB......',
    '......BBBBBBBBBB......',
    '.....BBBkBBBBkBBB.....',
    '.....BBBkBwwBkBBB.....',
    '..BB.BBqBwkkwBqBB.BB..',
    '..BBBBBBBwRRwBBBBBBB..',
    '...BBBBBBBwwBBBBBBB...',
    '....BBBBeeeeeeBBB.....',
    '.....BBBwwwwwwBB......',
    '.....BBwwwwwwwwB......',
    '.....eBwwwwwwwwBe.....',
    '.....eBBwwwwwwBBe.....',
    '.....eeBBBBBBBBee.....',
    '....eBBBBe..eBBBBe....',
    '....kBkBk....kBkBk....',
];
const SPRITE = [
    '.......w........',
    '......vwv.......',
    '..v...vwv...v...',
    '..vv.vvwvv.vv...',
    '...vvvwwvvvv....',
    '...vvvvvvvvv....',
    '..vvvkvvvkvvV...',
    'v.vvvkvvvkvvV.v.',
    'vvvqvvvvvvvqVvv.',
    '.vvvvvkkkvvvVV..',
    '...vvvvvvvvV....',
    '....vvvvvvV.....',
    '.....VvvVV......',
    '......VvV.......',
    '.......V........',
];
// A little white dog with a brown ear, eye patch and saddle.
const DOG_BODY = [
    '..........wwww...',
    '.........zzwwzz..',
    '........zzzwwzzw.',
    '........ozzwkwkw.',
    '........oozwwwwkk',
    '..wwzzzwwozawwww.',
    '..wzzzzzwwrrrrr..',
    '..wzzzzzwwwwgw...',
    '..wwzzzwwwwwww...',
    '..awwwwwwwwwwa...',
];
const DOG_LEGS = {
    stand: ['..wwa.....wwa....', '..ww.a....ww.a...'],
    run1: ['.www.......www...', 'ww..a.......aww..'],
    run2: ['...wwa...wwa.....', '....wwa.aww......'],
};
const DOG_TAIL = { up: ['.w', 'zw', '.w', '.w'], mid: ['w..', 'zw.', '.ww'] };
const DOG_SIT = [
    '.......wwww......',
    '......zzwwzz.....',
    '.....zzzwwzzw....',
    '.....ozzwkwkw....',
    '.....oozwwwwkk...',
    '......ozawwww....',
    '.....wwrrrrr.....',
    '....wzzwwgww.....',
    '...wzzzzwwww.....',
    '...wzzzzwwww.....',
    '...wwzzwwawa.....',
    '...awwwwwawa.....',
];
const CHEETAH_BODY = [
    '..............C...C...',
    '..............OCCCO...',
    '.............CCCOCCC..',
    '.............CCkCCkC..',
    '..CCCCOCCCOCCCCOwwOkk.',
    '.CCOCCCCOCCCOCCwwwww..',
    '.CCCCOCCCCOCCCCCww....',
    '.DCOCCCOCCCCOCC.......',
    '.DCCCOCCCOCCCCD.......',
    '..wwwwwwwwwwww........',
];
const CHEETAH_LEGS = {
    stand: ['.CC.D......CC.D.......', '.CC.D......CC.D.......', '.ww.a......ww.a.......'],
    run1: ['CCD..........CCD......', 'CC............CCD.....', 'w..............ww.....'],
    run2: ['..CCD....CCD..........', '...CCD..CCD...........', '....ww..ww............'],
};
const CHEETAH_TAIL = {
    up: ['.OO..', '.C...', 'CC...', 'OC...', '.CC..', '..CCC'],
    mid: ['OO...', 'OCC..', '..OC.', '...CC'],
};
const CHEETAH_SIT = [
    '........C...C....',
    '........OCCCO....',
    '.......CCCOCCC...',
    '.......CCkCCkC...',
    '.......CCOwwOkk..',
    '.......CCwwwww...',
    '......COCCww.....',
    '.....CCCCOww.....',
    '....COCCCCCw.....',
    '....CCCOCCCw.....',
    '...COCCCCOCC.....',
    '...CCCOCC.CC.....',
    '...DCCCCD.CC.....',
    '...wwwwwD.ww.....',
];
// A calf: all legs and nose, with nubs where the antlers will be.
const MOOSE_BODY = [
    '...........c.c..c.c...',
    '...........ccc..ccc...',
    '............cc..cc....',
    '.........NMMMccMMM....',
    '........NMqMMMMMMM....',
    '.........NNMMMMkMM....',
    '..NNNN....MMMMMkMMMM..',
    '.NMMMMMNMMMMMMMMMMUUU.',
    '.MMMMMMMMMMMMMMMMUUUkU',
    '.MMMMMMMMMMNMMMMMUUUUU',
    'NMMMMMMMMMM.NMMMUUUUUU',
    '.MMMMMMMMMM..NNNNUUUU.',
    '.MMMMMMMMMN...NN......',
    '.NNNNNNNNN....N.......',
];
const MOOSE_LEGS = {
    stand: ['.MM.N..MM.N...........', '.MM.N..MM.N...........', '.MM.N..MM.N...........', '.MM.N..MM.N...........', '.UU.U..UU.U...........', '.OO.O..OO.O...........'],
    run1: ['MMN....MMN............', 'MM.N...MM.N...........', 'MM..N...MM.N..........', 'M...N....MM.N.........', 'UU..U....UU.U.........', 'OO..O....OO.O.........'],
    run2: ['.MMN..NMM.............', '..MMNNMM..............', '..MM.NMM..............', '...MMNMM..............', '...UUUUU..............', '...OOOOO..............'],
};
// Bison calves are cinnamon colored, with a small hump and a darker, woolly head.
const BISON_BODY = [
    '......JJJJJ.........',
    '....JJJJJJJJJ.......',
    '..JJJJJJJJJJJc...c..',
    '.JJJJJJJJJJJjocooc..',
    '.JJJJJJJJJJjoooooo..',
    'jJJJJJJJJJqjooowko..',
    'jJJJJJJJJJjjooowkoo.',
    'jJJJJJJJJJJjoooozzz.',
    '.JJJJJJJJJJjooozzzkz',
    '.jJJJJJJJJJjjoozzzz.',
    '.jjJJJJJJJJjjOOOO...',
    '..jjjjjjjjjj..OO....',
];
const BISON_LEGS = {
    stand: ['..JJ.j...JJ.j.......', '..JJ.j...JJ.j.......', '..JJ.j...JJ.j.......', '..OO.O...OO.O.......'],
    run1: ['.JJj.....JJj........', 'JJ..j.....JJ.j......', 'JJ...j.....JJ.j.....', 'OO...O.....OO.O.....'],
    run2: ['..JJj...jJJ.........', '...JJj.jJJ..........', '...JJ.jJJ...........', '...OO.OOO...........'],
};
const BAT = [
    [
        'X...................X',
        'XX.....X.....X.....XX',
        'XxX....XX...XX....XxX',
        'XxxX...XqXXXqX...XxxX',
        '.XxxX.XXXXXXXXX.XxxX.',
        '.XxxxXXwkXXXwkXXxxxX.',
        '..XxxxXwkXqXwkXxxxX..',
        '...X.xXXXwXwXXXx.X...',
        '......xXXXXXXXx......',
        '.......xXXXXXx.......',
        '........O...O........',
    ],
    [
        '.....................',
        '.......X.....X.......',
        '.......XX...XX.......',
        '.......XqXXXqX.......',
        '....XXXXXXXXXXXXX....',
        '..XXxxXwkXXXwkXxxXX..',
        '.XxxxxXwkXqXwkXxxxxX.',
        'XxxxX.XXXwXwXXX.XxxxX',
        'XxX..xxXXXXXXXxx..XxX',
        'X......xXXXXXx......X',
        '........O...O........',
    ],
];
// A grown-up kangaroo, since the princess has to fit in the pouch.
const KANGAROO_HEAD = [
    '.A....A......',
    'EA...EA......',
    'EqA..EqA.....',
    'EqA..EqA.....',
    'EqqA.EqqA....',
    '.EqA..EqA....',
    '..EqA.EqA....',
    '..EAAAAA.....',
    '..EAAAAAAA...',
    '..EAAAkAAAA..',
    '..EAAAkAAAAk.',
    '..EAAAAAIIIIk',
    '..EEAAAIIIII.',
    '...EAAAAII...',
];
const KANGAROO_BODY = [
    '.......EAAAAI....',
    '.......EAAAAII...',
    '......EAAAAAII...',
    '......EAAAAAIII..',
    '.....EAAAAAAIII..',
    '.....EAAAAAAAII..',
    '....EAAAAAAAAIII.',
    '....EAAAAAAAAIII.',
    '...EAAAAAAAAAIII.',
    '...EAAEEEEAAAIIII',
    '..EAAEAAAAEAAIIII',
    '..EAAAAAAAAEAIIII',
    '..EAAAAAAAAAEAIII',
    '.EAAAAAAAAAAEAIII',
    '.EAAAAAAAAAAEAII.',
    '.EAAAAAAAAAAEAII.',
    '.EAAAAAAAAAAAII..',
    '..EAAAAAAAAAAI...',
];
const KANGAROO_ARM = ['EAA...', '.EAA..', '..EAAo', '...EEo'];
const KANGAROO_LEGS = {
    stand: ['....EEAAAAAAE......', '.....EEAAAAE.......', '......EAAE.........', '.....EAAAAAAAAA....', '.....EEEEEEEEEEoo..'],
    // Pushing off, tucked at the top of a hop, and stretched out in a jump.
    push: ['....EEAAAAAAE......', '....EEAAAE.........', '...EAAAE...........', '..EAAE.............', '..EEAAAo...........'],
    tuck: ['....EEAAAAAAE......', '......EAAAAAAAA....', '.....EEEEEEEEAAoo..', '...................', '...................'],
    air: ['....EEAAAAAAE......', '......EEAAAAAE.....', '.........EEAAAAA...', '...........EEEAAoo.', '...................'],
};
const KANGAROO_TAIL = {
    down: ['......EA', '.....EAA', '....EAA.', '...EAA..', '..EAA...', 'EEAA....', '.EE.....'],
    up: ['EE......', 'EAA.....', '.EAAA...', '..EEAAAA', '....EEAA'],
};
/** The pouch with nobody in it, and the front of it when she's sitting inside. */
const POUCH = ['EEEEEE', 'IIIIIE', 'IIIIIE'];
const POUCH_FRONT = [
    '..IppIIIIIIIIIk..',
    '.EEEEEEEEEEEEEEk.',
    'AAAAAAAIIIIIIIIEk',
    'AAAAAAIIIIIIIIIEk',
    'AAAAAAIIIIIIIIIEk',
    'AAAAAAAIIIIIIIEk.',
    'EAAAAAAAIIIIIEk..',
    '.EEAAAAAAEEEEk...',
    '...kkkkkkkkkk....',
];
/** Every kangaroo picture is this size, so she and the pouch line up with all of them. */
const KANGAROO_W = 36;
const KANGAROO_H = 38;
const FLAKE = ['...w.w...', '.w..w..w.', '..w.w.w..', 'w..www..w', '.wwwfwww.', 'w..www..w', '..w.w.w..', '.w..w..w.', '...w.w...'];
const HEART = ['.rr...rr.', 'rwrr.rrrr', 'rwrrrrrrr', 'rrrrrrrrR', '.rrrrrrR.', '..rrrrR..', '...rrR...', '....R....'];
const BOLT = [
    ['....f....', '..f.w.f..', '...www...', '.fwwwwwf.', '...www...', '..f.w.f..', '....f....'],
    ['..f...f..', '...w.w...', '.f.www.f.', '...www...', '.f.www.f.', '...w.w...', '..f...f..'],
];
const ICICLE = ['wffffffb', 'wwfffffb', '.wffffb.', '.wffffb.', '.wwfffb.', '..wffb..', '..wffb..', '..wffb..', '..wwfb..', '...wf...', '...wf...', '...wf...', '...ww...', '...w....'];
const LANTERN_OFF = ['....www....', '...ooooo...', '..o.....o..', '..ossssso..', '..osPPPso..', '..osPPPso..', '..osPPPso..', '..ossssso..', '...ooooo...', '.....o.....'];
const LANTERN_ON = ['....www....', '...ooooo...', '..o.....o..', '..ogggggo..', '..ogwwwgo..', '..ogwwwgo..', '..ogwwwgo..', '..ogggggo..', '...ooooo...', '.....o.....'];
const PAUSE = ['ww.ww', 'ww.ww', 'ww.ww', 'ww.ww', 'ww.ww', 'ww.ww', 'ww.ww'];
const LOGO = {
    F: ['#######', '#######', '##.....', '##.....', '#####..', '#####..', '##.....', '##.....', '##.....', '##.....'],
    R: ['######.', '#######', '##...##', '##...##', '######.', '#####..', '##.##..', '##..##.', '##...##', '##...##'],
    O: ['.#####.', '#######', '##...##', '##...##', '##...##', '##...##', '##...##', '##...##', '#######', '.#####.'],
    S: ['.######', '#######', '##.....', '##.....', '######.', '.######', '.....##', '.....##', '#######', '######.'],
    T: ['########', '########', '...##...', '...##...', '...##...', '...##...', '...##...', '...##...', '...##...', '...##...'],
    N: ['##...##', '###..##', '###..##', '####.##', '##.#.##', '##.#.##', '##.####', '##..###', '##..###', '##...##'],
    A: ['.#####.', '#######', '##...##', '##...##', '##...##', '#######', '#######', '##...##', '##...##', '##...##'],
    E: ['#######', '#######', '##.....', '##.....', '#####..', '#####..', '##.....', '##.....', '#######', '#######'],
    I: ['##', '##', '##', '##', '##', '##', '##', '##', '##', '##'],
    K: ['##...##', '##..##.', '##.##..', '####...', '###....', '####...', '##.##..', '##..##.', '##..###', '##...##'],
    L: ['##.....', '##.....', '##.....', '##.....', '##.....', '##.....', '##.....', '##.....', '#######', '#######'],
    W: ['##.....##', '##.....##', '##.....##', '##..#..##', '##..#..##', '##.###.##', '##.###.##', '####.####', '###...###', '##.....##'],
    ' ': ['...', '...', '...', '...', '...', '...', '...', '...', '...', '...'],
};
export function canvas(w, h) {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const g = c.getContext('2d');
    if (!g)
        throw new Error('This browser can’t draw the game.');
    return [c, g];
}
function flip(src) {
    const [c, g] = canvas(src.width, src.height);
    g.translate(src.width, 0);
    g.scale(-1, 1);
    g.drawImage(src, 0, 0);
    return c;
}
/** Draws a grid with a one-pixel dark outline, so everything reads against snow and night alike. */
function paint(grid, outline = COLORS.k, recolor) {
    const w = Math.max(...grid.map((r) => r.length));
    const h = grid.length;
    const [c, g] = canvas(w + 2, h + 2);
    const on = (x, y) => (grid[y]?.[x] ?? '.') !== '.';
    for (let y = -1; y <= h; y++)
        for (let x = -1; x <= w; x++) {
            const ch = grid[y]?.[x] ?? '.';
            if (ch !== '.')
                g.fillStyle = recolor ? recolor(ch) : COLORS[ch];
            else if (outline && (on(x - 1, y) || on(x + 1, y) || on(x, y - 1) || on(x, y + 1)))
                g.fillStyle = outline;
            else
                continue;
            g.fillRect(x + 1, y + 1, 1, 1);
        }
    return { right: c, left: flip(c), w: w + 2, h: h + 2 };
}
function light(ch) {
    const n = parseInt(COLORS[ch].slice(1), 16);
    return ((n >> 16) * 3 + ((n >> 8) & 255) * 5 + (n & 255) * 2) / 10;
}
/** The same figure carved in stone, with snow on its head and shoulders. */
function carve(grid) {
    const s = paint(grid, COLORS.k, (ch) => {
        const l = light(ch);
        return l > 205 ? '#a9c4da' : l > 140 ? '#8fb0cc' : l > 85 ? '#6b90b5' : '#4d6f96';
    });
    const g = s.right.getContext('2d');
    g.fillStyle = '#f3f8fa';
    for (let x = 0; x < grid[0].length; x++) {
        const y = grid.findIndex((r) => (r[x] ?? '.') !== '.');
        if (y >= 0 && y < grid.length * 0.75)
            g.fillRect(x + 1, y, 1, 2);
    }
    return s;
}
/** The same creature turned to ice: its shading survives as shades of blue, inside a shell. */
function freeze(grid) {
    const inner = paint(grid, '#2f6490', (ch) => {
        const l = light(ch);
        return l > 205 ? '#f3f8fa' : l > 140 ? '#a4dcee' : l > 85 ? '#7fc0de' : l > 50 ? '#579fc7' : '#2f6490';
    });
    const w = inner.w + 4;
    const h = inner.h + 3;
    const [c, g] = canvas(w, h);
    // A chipped block of ice around it.
    g.fillStyle = '#579fc7';
    g.fillRect(2, 0, w - 4, h);
    g.fillRect(0, 3, w, h - 4);
    g.fillRect(1, 1, w - 2, h - 1);
    g.fillStyle = '#c4ebf5';
    g.fillRect(2, 1, w - 4, h - 2);
    g.fillRect(1, 3, w - 2, h - 5);
    g.fillStyle = '#a4dcee';
    for (let y = 2; y < h - 1; y++)
        for (let x = 2; x < w - 2; x++)
            if ((x + y) % 11 < 4)
                g.fillRect(x, y, 1, 1);
    g.drawImage(inner.right, 2, 2);
    g.fillStyle = '#f3f8fa';
    g.fillRect(3, 2, Math.floor(w / 3), 1);
    g.fillRect(2, 3, 1, Math.floor(h / 3));
    g.fillRect(w - 4, h - 6, 1, 3);
    return { right: c, left: flip(c), w, h };
}
/** The game's name, one line under the other. */
function title(lines, scale) {
    const rows = lines.map((l) => logo(l, scale));
    const step = 10 * scale + 9;
    const [c, g] = canvas(Math.max(...rows.map((r) => r.width)), step * (rows.length - 1) + rows[0].height);
    rows.forEach((r, i) => g.drawImage(r, Math.round((c.width - r.width) / 2), i * step));
    return c;
}
function logo(text, scale) {
    const letters = [...text].map((ch) => LOGO[ch]);
    const w = letters.reduce((n, l) => n + l[0].length + 1, -1);
    const [c, g] = canvas(w * scale + 6, 10 * scale + 14);
    const fill = (color, dx, dy, test) => {
        g.fillStyle = color;
        let ox = 0;
        for (const l of letters) {
            l.forEach((row, y) => {
                for (let x = 0; x < row.length; x++)
                    if (row[x] === '#' && test(y))
                        g.fillRect((ox + x) * scale + 3 + dx, y * scale + 6 + dy, scale, scale);
            });
            ox += l[0].length + 1;
        }
    };
    for (const [dx, dy] of [[-2, 0], [2, 0], [0, -2], [0, 2], [-2, 4], [2, 4], [0, 5], [-1, -1], [1, -1]])
        fill('#141d31', dx, dy, () => true);
    fill('#2f6490', 0, 3, () => true);
    fill('#579fc7', 0, 0, () => true);
    fill('#a4dcee', 0, 0, (y) => y < 6);
    fill('#d3f0f7', 0, 0, (y) => y < 3);
    // Snow lying on every upward edge.
    let ox = 0;
    letters.forEach((l, n) => {
        l.forEach((row, y) => {
            for (let x = 0; x < row.length; x++) {
                if (row[x] !== '#' || (y > 0 && l[y - 1][x] === '#'))
                    continue;
                const px = (ox + x) * scale + 3;
                const lump = (x * 7 + n * 3 + y) % 3;
                g.fillStyle = '#ffffff';
                g.fillRect(px, y * scale + 5 - (lump ? 1 : 0), scale, 3);
                if (lump === 1)
                    g.fillRect(px, y * scale + 7, 1, 3);
            }
        });
        ox += l[0].length + 1;
    });
    return c;
}
/** The charged blast: a snowflake the size of the princess, in a ball of cold light. */
function blast(frame) {
    const [c, g] = canvas(23, 23);
    const at = (x, y, color) => {
        g.fillStyle = color;
        g.fillRect(11 + x, 11 + y, 1, 1);
    };
    for (let y = -11; y <= 11; y++)
        for (let x = -11; x <= 11; x++) {
            const d = Math.hypot(x, y);
            if (d < 11.3)
                at(x, y, d > 10.2 ? COLORS.d : d > 8.6 ? COLORS.b : (x + y + frame) & 1 && d > 6 ? '#7cc0de' : COLORS.f);
        }
    for (let i = 1; i <= 9; i++)
        for (const [x, y] of [[i, 0], [-i, 0], [0, i], [0, -i]])
            at(x, y, '#ffffff');
    for (let i = 1; i <= 6; i++)
        for (const sx of [-1, 1])
            for (const sy of [-1, 1])
                at(i * sx, i * sy, '#ffffff');
    const tip = frame ? 5 : 6;
    for (const s of [-1, 1])
        for (const k of [-1, 1])
            for (let i = 1; i < 3; i++) {
                at((tip + i) * s, i * k, '#ffffff');
                at(i * k, (tip + i) * s, '#ffffff');
            }
    at(0, 0, '#ffffff');
    return c;
}
export function buildArt() {
    const enemy = (frames, extra = {}) => ({
        walk: frames.map((f) => paint(f)),
        frozen: freeze(frames[0]),
        white: frames.map((f) => paint(f, COLORS.k, () => '#ffffff')),
        extra: Object.fromEntries(Object.entries(extra).map(([k, g]) => [k, paint(g)])),
    });
    const bats = BAT.map((b) => paint(b));
    const runs = [['run1', 0], ['run2', -1], ['run3', -1], ['run1', 0], ['run2', -1], ['run3', -1]];
    const heroine = (body) => {
        const pose = (legs, arm, cape, bob = 0) => princess(legs, arm, cape, bob, body);
        return {
            idle: [paint(pose('stand', 'rest', null)), paint(stampIdle(body))],
            run: runs.map(([l, bob]) => paint(pose(l, 'rest', 'run', bob))),
            jump: paint(pose('jump', 'up', 'jump')),
            fall: paint(pose('fall', 'up', 'fall')),
            smash: paint(pose('jump', 'down', 'fall')),
            cast: paint(pose('stand', 'cast', null)),
            castRun: runs.map(([l, bob]) => paint(pose(l, 'cast', 'run', bob))),
            castAir: paint(pose('jump', 'cast', 'jump')),
            pouch: { rest: tucked(body, 'rest'), up: tucked(body, 'up'), cast: tucked(body, 'cast') },
            hurt: paint(pose('jump', 'rest', 'fall').map((r) => r.replace(/k(p+)k/, 'q$1q'))),
        };
    };
    return {
        princess: heroine(BODY),
        princessFrost: heroine(BODY_FROST),
        statues: [carve(BEAR_UP), carve(princess('stand', 'rest', null)), carve(moose('stand')), carve(bison('stand'))],
        penguin: enemy([stamp(16, 16, [PENGUIN_TOP, 0, 0], [['...ggg...ggg....'], 0, 15]), stamp(16, 16, [PENGUIN_TOP, 0, 0], [['.....gggggg.....'], 0, 15])], { slide: PENGUIN_SLIDE }),
        troll: enemy(TROLL_LEGS.map((l) => stamp(22, 22, [TROLL, 0, 0], [l, 0, 19]))),
        walrus: enemy(WALRUS_FEET.map((f) => stamp(24, 17, [WALRUS_BODY, 0, 6], [f, 0, 15], [WALRUS_HEAD, 12, 0])), {
            up: stamp(24, 22, [WALRUS_BODY, 0, 11], [WALRUS_FEET[0], 0, 20], [WALRUS_CHEST, 11, 7], [WALRUS_HEAD, 11, 0]),
            slide: stamp(27, 14, [WALRUS_BODY, 0, 5], [WALRUS_HEAD, 15, 1]),
        }),
        wolf: enemy([wolf('a'), wolf('b')], { crouch: wolf('low'), leap: wolf('leap') }),
        owl: enemy([owl('down'), owl('up')], { dive: owl('dive') }),
        bear: enemy(BEAR_LEGS.map((l) => stamp(22, 15, [BEAR, 0, 0], [l, 0, 13])), { up: BEAR_UP }),
        hedgehog: enemy(HEDGEHOG_FEET.map((f) => stamp(17, 11, [f, 0, 10], [HEDGEHOG, 0, 0])), { ball: HEDGEHOG_BALL, roll: HEDGEHOG_ROLL }),
        sprite: enemy([SPRITE, SPRITE.map((r, y) => (y > 6 && y < 9 ? '.' + r.slice(1, 14) + '..' : r))]),
        dog: {
            stand: [paint(dog('stand', 'mid')), paint(dog('stand', 'up'))],
            run: [paint(dog('run1', 'mid')), paint(dog('run2', 'up', -1))],
            air: paint(dog('run1', 'up')),
            sit: [paint(stamp(17, 13, [DOG_SIT, 0, 1], [['w..', '.w.', '.ww'], 1, 10])), paint(stamp(17, 13, [DOG_SIT, 0, 1], [['.w.', '.w.', '.ww'], 1, 10]))],
        },
        cheetah: {
            stand: [paint(cheetah('stand', 'up')), paint(cheetah('stand', 'mid'))],
            run: [paint(cheetah('run1', 'mid')), paint(cheetah('run2', 'mid', -1))],
            air: paint(cheetah('run1', 'up')),
            sit: [['OO...', 'OCCCC'], ['.OO..', '..CCC']].map((tail) => paint(stamp(22, 14, [tail, 2, 12], [CHEETAH_SIT, 4, 0]))),
        },
        moose: {
            stand: [paint(moose('stand')), paint(moose('stand', 1))],
            run: [paint(moose('run1')), paint(moose('run2', -1))],
            air: paint(moose('run1')),
            sit: [paint(moose('stand')), paint(moose('stand', 1))],
        },
        bison: {
            stand: [paint(bison('stand')), paint(bison('stand', 1))],
            run: [paint(bison('run1')), paint(bison('run2', -1))],
            air: paint(bison('run1')),
            sit: [paint(bison('stand')), paint(bison('stand', 1))],
        },
        kangaroo: {
            stand: [paint(kangaroo('stand', 'down')), paint(kangaroo('stand', 'down', 1))],
            run: [paint(kangaroo('push', 'down')), paint(kangaroo('tuck', 'up'))],
            air: paint(kangaroo('air', 'up')),
            sit: [paint(kangaroo('stand', 'down')), paint(kangaroo('stand', 'down', 1))],
        },
        pouch: paint(stamp(KANGAROO_W, KANGAROO_H, [POUCH_FRONT, 11, 28]), null),
        bat: { stand: bats, run: bats, air: bats[0], sit: bats },
        flake: [paint(FLAKE, '#2f6490'), paint(['..w.w..', '.w.w.w.', '..www..', 'w.www.w', '.wwfww.', 'w.www.w', '..www..', '.w.w.w.', '..w.w..'], '#2f6490')],
        heart: paint(HEART),
        heartEmpty: paint(HEART, COLORS.k, () => '#3a4f6c'),
        bolt: BOLT.map((b) => paint(b, null)),
        blast: [blast(0), blast(1)],
        icicle: paint(ICICLE, '#2f6490'),
        lanternOff: paint(LANTERN_OFF),
        lanternOn: paint(LANTERN_ON),
        pause: paint(PAUSE, null),
        logo: title(['A SNOWFLAKE', 'TRAIL'], 3),
    };
    function dog(legs, tail, bob = 0) {
        return stamp(17, 13, [DOG_LEGS[legs], 0, 11], [DOG_BODY, 0, 1 + bob], [DOG_TAIL[tail], 0, 3 + bob]);
    }
    function cheetah(legs, tail, bob = 0) {
        return stamp(26, 14, [CHEETAH_LEGS[legs], 4, 11], [CHEETAH_BODY, 4, 1 + bob], [CHEETAH_TAIL[tail], 1, (tail === 'up' ? 1 : 3) + bob]);
    }
    function bison(legs, bob = 0) {
        return stamp(20, 17, [BISON_LEGS[legs], 0, 13], [BISON_BODY, 0, 1 + bob]);
    }
    function kangaroo(legs, tail, bob = 0) {
        return stamp(KANGAROO_W, KANGAROO_H, [KANGAROO_LEGS[legs], 5, 33], [KANGAROO_TAIL[tail], 0, tail === 'up' ? 26 : 30], [KANGAROO_BODY, 5, 15 + bob], [POUCH, 16, 26 + bob], [KANGAROO_HEAD, 10, 1 + bob], [KANGAROO_ARM, 15, 20 + bob]);
    }
    /** The part of her that shows above the pouch, placed to go on top of the kangaroo. */
    function tucked(body, arm) {
        const top = stamp(26, 16, [body.slice(0, 15), 3, 1], [ARM[arm].grid, 3 + ARM[arm].at[0], 1 + ARM[arm].at[1]]);
        return paint(stamp(KANGAROO_W, KANGAROO_H, [top, 9, 14]));
    }
    function moose(legs, bob = 0) {
        return stamp(22, 21, [MOOSE_LEGS[legs], 0, 15], [MOOSE_BODY, 0, 1 + bob]);
    }
    function stampIdle(body) {
        // Breathing: everything above the hem drops one pixel.
        return stamp(28, 25, [LEGS.stand, 3, 22], [body, 3, 2], [ARM.rest.grid, 15, 10], [LEGS.stand, 3, 22]);
    }
}
