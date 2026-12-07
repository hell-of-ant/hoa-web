/* 픽셀 스프라이트 묶음: PX.img(이름) → 픽셀 그림 data URI, PX.list → 쪽지 장식 목록 */
(function () {
  var C = {
    G: '#1f7a3a', g: '#34a853', L: '#7bd389', R: '#d9343c', r: '#ff7b7b', Y: '#ffd23f', y: '#fff3b0',
    W: '#ffffff', w: '#cfd9e8', B: '#6b3f22', b: '#b9783f', K: '#24152b', O: '#ff9f43',
    P: '#a596ff', p: '#ddd6ff', S: '#a9b4c8', s: '#7d8aa3', T: '#2a2433', N: '#f2c79b', n: '#e3a566',
    A: '#d9343c', a: '#ff7b7b', D: '#8f1c24', Q: '#1b2a5a'
  };
  var S = {
    tree: [
      '.........Y.........', '........YYY........', '.........Y.........', '........gGg........',
      '.......gGGGg.......', '......gGGRGGg......', '.....gGGGGGGGg.....', '......gGGGYGg......',
      '.....gGGGGGGGg.....', '....gGGPGGGGGGg....', '...gGGGGGGGGRGGg...', '....gGGGGYGGGGg....',
      '...gGGGGGGGGGGGg...', '..gGGRGGGGGGGPGGg..', '.gGGGGGGGGGGGGGGGg.', '...gGGGGGYGGGGGg...',
      '..gGGGGGGGGGGGGGg..', '.gGGPGGGGGGGGGRGGg.', 'gGGGGGGGGGGGGGGGGGg', '........BBB........',
      '........BBB........', '.......RRRRR.......', '.......RRRRR.......'
    ],
    house: [
      '.....WWWWWWWW.......', '....WWWWWWWWWW......', '...WWWWWWWWWWWW.....', '..RRRRRRRRRRRRRR....',
      '.RRRRRRRRRRRRRRRR...', '..BBBBBBBBBBBBBB....', '..BByyBBBBBByyBB....', '..BByyBBBBBByyBB....',
      '..BBBBBBBKKBBBBB....', '..BBBBBBBKKBBBBB....', '..BBBBBBBKKBBBBB....'
    ],
    moon: ['...YYYY..', '..YYY....', '.YYY.....', '.YYy.....', '.YYy.....', '.YYY.....', '..YYY....', '...YYYY..'],
    fire: [
      'SSSSSSSSSSSSSSSSSSSSSS', 'ssssssssssssssssssssss', '..SSSSSSSSSSSSSSSSSS..', '..SS..............SS..',
      '..SS..KKKKKKKKKK..SS..', '..SS..K...OO...K..SS..', '..SS..K..OYYO..K..SS..', '..SS..K.OYYYYO.K..SS..',
      '..SS..K.ORYYRO.K..SS..', '..SS..KBBBBBBBBK..SS..', '..SSSSSSSSSSSSSSSSSS..'
    ],
    wreath: [
      '.....gggGg.....', '...gGgRgGgGg...', '..gGg.....gGg..', '.gG.........Gg.', '.gR.........Rg.',
      'gG...........Gg', 'gG...........Gg', 'Gg...........gG', 'gG...........Rg', '.Gg.........gG.',
      '.gR.........gG.', '..gGg.....gGg..', '...gGgRRRgGg...', '.....RRWRR.....', '....RR...RR....'
    ],
    bigsock: ['..KKK...................', '.K...K..................', '.K...KKKKKKKKKKKKKKKKK..', '..KKKWWWWWWWWWWWWWWWWK..', '....KWwWWWwWWWwWWWwWWK..', '....KWWWwWWWWwWWWWwWWK..', '....KwWWWWwWWWWwWWWWwK..', '....KKKKKKKKKKKKKKKKKK..', '.....KaAAAAAAAAAAAAAK...', '.....KaAAAAAAAAAAAAAK...', '.....KGGGGGGGGGGGGGGK...', '.....KAAAAWAAAAAWAAAK...', '.....KAAAWWWAAAWWWAAK...', '.....KAAAAWAAAAAWAAAK...', '.....KGGGGGGGGGGGGGGK...', '.....KaAAAAAAAAAAAADK...', '.....KAAAAAAAAAAAAADK...', '.....KAAAAWAAAAAWAADK...', '....KAAAAWWWAAAWWWADK...', '...KAAAAAAWAAAAAWAADK...', '..KAAAAAAAAAAAAAAAADK...', '.KGGAAAAAAAAAAAAAADDK...', 'KGGGGAAAAAAAAAAAADDK....', 'KGGGGGAAAAAAAAADDDK.....', 'KGGGGGGDDDDDDDDDKK......', '.KKGGGGKKKKKKKKK........', '...KKKK.................'],
    bigsnowman: ['........KKKKKKKK........', '........KTTTTTTK........', '........KTTTTTTK........', '........KTTTTTTK........', '........KAAAAAAK........', '......KKKKKKKKKKKK......', '.......KWWWWWWWWK.......', '......KWWKWWWWKWWK......', '......KWWKWWWWKWWK......', '......KWWWWOOWWWWK......', '......KWWWWWOOOWWK......', '......KwWKWKWKWWwK......', '.......KwWWWWWWwK.......', '.....KKAAAAAAAAAAKK.....', '.....KaAAAAAAAAAADK.....', '....KWWWWWWAAWWWWWWK....', '...KWWWWWWWAAWWWWWWwK...', 'B..KWWWWWWWAAKWWWWWwK..B', '.B.KWWWWWWWWWWWWWWWwK.B.', '..BKWWWWWWWWKWWWWWwwKB..', '...KWWWWWWWWWWWWWWwwK...', '....KwWWWWWWWWWWWwwK....', '...KWWWWWWWWWWWWWWWwK...', '..KWWWWWWWWKWWWWWWWwwK..', '.KWWWWWWWWWWWWWWWWWWwwK.', '.KWWWWWWWWWWWWWWWWWWwwK.', '.KWWWWWWWWWKWWWWWWWwwwK.', '.KwWWWWWWWWWWWWWWWWwwwK.', '..KwwWWWWWWWWWWWWwwwwK..', '...KKwwwwwwwwwwwwwwKK...', '.....KKKKKKKKKKKKKK.....'],
    pine: ['....W....', '...WGW...', '..WGGGW..', '...GgG...', '..GGgGG..', '.WGGGGGW.', '..GGgGG..', '.GGGgGGG.', 'WGGGGGGGW', '....B....', '....B....'],
    window: ['KKKKKKKKKKKKKKKK', 'KbbbbbbbbbbbbbbK', 'KbQQQQQQbQQQQQbK', 'KbQQWQQQbQQQWQbK', 'KbQQQQQQbQQQQQbK', 'KbQQQQWQbQWQQQbK', 'KbQQQQQQbQQQQQbK', 'KbbbbbbbbbbbbbbK', 'KbQWQQQQbQQQQWbK', 'KbQQQQQQbQQQQQbK', 'KbWWWQQQbQQWWWbK', 'KbWWWWWWbWWWWWbK', 'KbbbbbbbbbbbbbbK', 'KKKKKKKKKKKKKKKK'],
    cake: ['....Y.....', '....R.....', '..KKKKKK..', '.KWWWWWWK.', '.KrrrrrrK.', '.KWWWWWWK.', '.KbbbbbbK.', 'KWWWWWWWWK'],
    flags: ['KKKKKKKKKKKKKKKKKKKKKKKKKKKKKK', '.RRRR..GGGG..YYYY..RRRR..GGGG.', '..RR....GG....YY....RR....GG..'],
    garland: ['g.R.g.Y.g.P.g.R.g.Y.g.P.g', '.g.g.g.g.g.g.g.g.g.g.g.g.'],
    flake: ['.W.', 'WwW', '.W.'],
    ball: ['......KKKK......','......KYYK......','.....KKYYKK.....','....KKAAAAKK....','...KAaaAAAADK...','..KAaaAAAAAADK..','..KAaAAAAAAADK..','.KYYYYYYYYYYYYK.','.KAWAAWAAWAAWDK.','.KYYYYYYYYYYYYK.','..KAAAAAAAAADK..','..KAAAAAAAADDK..','...KAAAAAADDK...','....KKDDDDKK....','......KKKK......'],
    star: ['.......KK.......','......KAAK......','......KaAK......','.....KAaAAK.....','KKKKKKAaAAKKKKKK','KAAAAAAaAAAAAADK','.KAAAAaAAAAAADK.','..KAAAAAAAAADK..','...KAAAAAAADK...','...KAAAAAAADK...','..KAAAADDAAADK..','..KAAADKKDAADK..','.KAADKK..KKDADK.','.KADK......KDDK.','.KKK........KKK.'],
    bell: ['....KK....KK....','...KRRK..KRRK...','....KRRKKRRK....','......KRRK......','.....KKAAKK.....','....KAaAAAAK....','...KAaaAAAADK...','...KAaAAAAADK...','...KAaAAAAADK...','..KAaAAAAAAADK..','..KAAAAAAAAADK..','.KAAAAAAAAAAADK.','.KKKKKKKKKKKKKK.','......KYYK......','.......KK.......'],
    candy: ['.....KKKKK......','....KAWWAAK.....','...KWWKKKAAK....','...KWK...KWWK...','...KKK...KWAK...','.........KAAK...','.........KAWK...','.........KWWK...','.........KWAK...','.........KAAK...','.........KAWK...','.........KWWK...','.........KWAK...','.........KAAK...','.........KKKK...'],
    gift: ['....KK....KK....','...KYYK..KYYK...','...KYyYKKYyYK...','....KYYYYYYK....','.KKKKKKYYKKKKKK.','.KaAAAAYYAAAAAK.','.KAAAAAYYAAAAAK.','.KKKKKKYYKKKKKK.','..KaAAAYYAAAAK..','..KAAAAYYAAAAK..','..KAAAAYYAAADK..','..KAAAAYYAAADK..','..KAAAAYYAADDK..','..KDDDDYYDDDDK..','..KKKKKKKKKKKK..'],
    sock: ['....KKKKKKKK....','....KWWWWWWK....','....KWwWwWwK....','....KKKKKKKK....','....KaAAAAAK....','....KaAWAAAK....','....KAAAAAAK....','....KAAAWAAK....','....KAAAAAAK....','...KAAAAAAADK...','..KAAAAAAAADK...','.KWWAAAAAADDK...','.KWWWAAAADDK....','.KKWWWDDDKK.....','..KKKKKKK.......'],
    heart: ['................','..KKKK...KKKK...','.KAaaAK.KAAAAK..','KAaWaAAKAAAAADK.','KAaaAAAAAAAAADK.','KAaAAAAAAAAAADK.','KAAAAAAAAAAADDK.','.KAAAAAAAAAADK..','..KAAAAAAAADK...','...KAAAAAADK....','....KAAAADK.....','.....KAADK......','......KDK.......','.......K........'],
    snowman: ['.....KKKKKK.....','.....KTTTTK.....','.....KTTTTK.....','....KKKKKKKK....','.....KWWWWK.....','....KWKWWKWK....','....KWWOOWWK....','....KAAAAAAK....','...KWWAAWWWWK...','..KWWWWAKWWWwK..','..KWWWWWWWWWwK..','..KWWWWKWWWWwK..','..KWWWWWWWWwwK..','...KwWWWWWwwK...','....KKKKKKKK....'],
    cookie: ['.....KKKKK......','....KnnbbbK.....','....KnKbKbK.....','....KbbbbbK.....','....KbWWWbK.....','.KKKKbbbbbKKKK..','KnnbbbbAbbbbbbK.','KbWbbbbbbbbbWbK.','.KKKKbbAbbKKKK..','....KbbbbbK.....','...KbbbAbbbK....','...KbbKKKbbK....','..KbWbK.KbWbK...','..KbbbK.KbbbK...','..KKKKK.KKKKK...'],
    mitten: ['.....KKKKK......','....KaAAAAK.....','...KaAAAAAAK....','KK.KAAWAWAAK....','KAKKAAAAAAAK....','KAAKAAWAWAAK....','KAAAAAAAAAAK....','.KAAAAAAAAADK...','..KAAAAAAAADK...','..KAAAAAAADDK...','..KKKKKKKKKKK...','..KWWWWWWWWWK...','..KWwWwWwWwWK...','..KKKKKKKKKKK...'],
    hat: ['...........KKK..','..........KWWWK.','........KKKWWWK.','......KKAAKKKK..','.....KAaAAAK....','....KAaAAAAK....','....KAaAAAADK...','...KAAAAAAADK...','...KAAAAAAAADK..','..KAAAAAAAAADK..','.KKKKKKKKKKKKKK.','.KWWWWWWWWWWWWK.','.KWwWWwWWwWWwWK.','.KKKKKKKKKKKKKK.'],
    cocoa: ['....S...S.......','.....S...S......','....S...S.......','................','..KKKKKKKKKK....','..KTTWTTTWTK....','..KTWWTTTTTKKK..','..KaAAAAAAAK.AK.','..KaAAWAWAAK.AK.','..KAAAAAAAAKKAK.','..KAAAAAAAAAKK..','..KAAAAAAAADK...','..KDAAAAAADDK...','...KDDDDDDDK....','....KKKKKKK.....'],
  };
  var V = {
    red: { A: '#d9343c', a: '#ff7b7b', D: '#8f1c24' }, green: { A: '#34a853', a: '#7bd389', D: '#1f6b34' },
    blue: { A: '#3b7be0', a: '#8ab8ff', D: '#1f4a9a' }, purple: { A: '#a596ff', a: '#ddd6ff', D: '#6c5fd1' },
    gold: { A: '#ffc21a', a: '#fff3b0', D: '#c98a00' }, pink: { A: '#ff6fae', a: '#ffc2dc', D: '#c2457d' }
  };
  var DEF = { star: 'gold', bell: 'gold', mitten: 'green', ball: 'red' };
  var cache = {};
  function img(name, variant, over) {
    var vk = variant || DEF[name] || 'red', key = name + '/' + vk + '/' + (over ? JSON.stringify(over) : '');
    if (cache[key]) return cache[key];
    var pal = Object.assign({}, C, V[vk] || V.red, over || {});
    var rows = S[name] || S.ball, w = 0, h = rows.length, by = {};
    rows.forEach(function (r) { if (r.length > w) w = r.length; });
    rows.forEach(function (r, y) {
      var x = 0;
      while (x < r.length) {
        var ch = r[x];
        if (ch === '.' || !pal[ch]) { x++; continue; }
        var s = x; while (x < r.length && r[x] === ch) x++;
        by[ch] = (by[ch] || '') + 'M' + s + ' ' + y + 'h' + (x - s) + 'v1h-' + (x - s) + 'z';
      }
    });
    var body = Object.keys(by).map(function (k) { return '<path fill="' + pal[k] + '" d="' + by[k] + '"/>'; }).join('');
    var svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + w + ' ' + h + '" shape-rendering="crispEdges">' + body + '</svg>';
    cache[key] = 'data:image/svg+xml,' + encodeURIComponent(svg);
    return cache[key];
  }
  var list = [
    { id: 'ball', name: '볼', cat: 'orn' }, { id: 'star', name: '별', cat: 'orn' }, { id: 'bell', name: '종', cat: 'orn' }, { id: 'heart', name: '하트', cat: 'orn' },
    { id: 'candy', name: '지팡이 사탕', cat: 'food' }, { id: 'cookie', name: '진저쿠키', cat: 'food' }, { id: 'cocoa', name: '코코아', cat: 'food' }, { id: 'gift', name: '선물 상자', cat: 'food' },
    { id: 'snowman', name: '눈사람', cat: 'item' }, { id: 'sock', name: '양말', cat: 'item' }, { id: 'mitten', name: '장갑', cat: 'item' }, { id: 'hat', name: '산타 모자', cat: 'item' }
  ];
  var colors = [
    { id: 'red', name: '빨강', hex: '#d9343c' }, { id: 'green', name: '초록', hex: '#34a853' }, { id: 'gold', name: '금색', hex: '#ffc21a' },
    { id: 'blue', name: '파랑', hex: '#3b7be0' }, { id: 'purple', name: '보라', hex: '#a596ff' }, { id: 'pink', name: '분홍', hex: '#ff6fae' }
  ];
  window.PX = { img: img, list: list, colors: colors };
})();
