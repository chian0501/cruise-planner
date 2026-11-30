/* 可公開的靜態尋找目錄；使用者狀態不寫在此檔。價格只作 2026-11-28 研究參考。 */
(function () {
  'use strict';
  const groups = [
    { id: 'miyako-drug', title: '宮古島・MORI 藥妝日用品', stores: ['MORI（原行程）'], note: '藥妝、日用品只在原店尋找；沒有現場庫存證據。' },
    { id: 'miyako-food', title: '宮古島・島之站／MaxValu 食品', stores: ['島之站宮古（原行程）', 'MaxValu（原行程）'], note: '品項與包裝請現場核對；不為此增加停靠。' },
    { id: 'naha', title: '那霸・首里城／PARCO CITY', stores: ['首里城紀念品區（原行程）', 'PARCO CITY（原行程）'], note: '首里城 11:30 固定時段、原定回船時間優先。' },
    { id: 'ishigaki', title: '石垣島・市場／Euglena Mall', stores: ['公設市場／Euglena Mall（原動線）'], note: '補前兩天未買到的食品；最後日本港退稅、回船優先。' },
    { id: 'passing', title: '路過超商／門市才進', stores: ['原動線路過的超商／門市'], note: '不為限量品繞路；是否販售、活動檔期與贈品數量均待現場確認。' },
    { id: 'encounter', title: '原店遇到才買・不另跑專賣店', stores: ['原行程店家（同款待核）'], note: '不另跑國際通、達磨寺、水族館、機場或玩具專賣店。沖繩三線琴／特色人孔蓋隨手看，不列採買任務。' }
  ];
  const items = [];
  // 一筆對應來源的一列；複合品項保留原組合，價格不可誤當單一商品報價。
  function add(id, group, zh, ja, category, amount = null, label = '', url = '', note = '', evidence = '') {
    items.push({ id, group, zh, ja, category, price: { amount, currency: 'JPY', label: label || '價格待核' },
      stores: groups.find(g => g.id === group).stores.slice(),
      sources: url ? [{ label: '來源／包裝（需網路）', url }] : [],
      evidence: evidence || (url ? '2026-11-28 研究來源連結；參考價與實際販售需現場核對。' : '2026-11-28 提供的研究／截圖商品描述；確切官方商品頁、售價待核。'),
      note, stock: 'unconfirmed' });
  }
  add('ihada-face-protect-powder', 'miyako-drug', 'IHADA 防護蜜粉', 'IHADA 薬用フェイスプロテクトパウダー', '藥妝', null, '9g ¥1,980／補充 ¥1,760', 'https://www.shiseido.co.jp/ihada/products/face-protect-powder.html', 'SPF40 PA++++；白藍橘盒。');
  add('nature-conc-heel-stick', 'miyako-drug', 'Nature Conc 足跟保濕棒', 'ネイチャーコンク 薬用かかと保湿スティック', '藥妝', null, '', '', '紅色吊卡；確切規格、價格待核。');
  add('lululun-okinawa', 'miyako-drug', '沖繩 LuLuLun 面膜／護髮組', '沖縄ルルルン', '藥妝', null, '香檬／西印度櫻桃 ¥1,980；月桃／蘆薈／護髮組 ¥1,650', 'https://lululun.com/lp?u=tabisuru_okinawa');
  add('kansosan-primer', 'miyako-drug', '乾燥小姐妝前乳', '乾燥さん 保湿力スキンケア下地', '藥妝');
  add('cp-lip-essence', 'miyako-drug', 'Cp-Lip 護唇精華', 'Cp-Lip（正式日文品名待核）', '藥妝');
  add('tsururi-pore-pen', 'miyako-drug', 'TSURURI 毛孔清潔筆', 'TSURURI（正式日文品名待核）', '藥妝');
  add('essential-hair-essence', 'miyako-drug', 'Essential 護髮精華', 'Essential（正式日文品名待核）', '藥妝');
  add('hamigakido-toothpaste', 'miyako-drug', '歯磨き堂牙膏', '歯磨き堂（款式待核）', '日用品');
  add('refa-heart-comb-aira', 'miyako-drug', 'ReFa 愛心尖尾梳', 'ReFa ハートコーム アイラ', '日用品', null, '', '', 'MORI 無貨，原 PARCO 動線再看。');
  add('meme-eye-drops', 'miyako-drug', 'me+me 眼藥水', 'me+me（正式日文品名待核）', '藥妝', null, '', '', '按個人需求與藥師建議，不囤藥。');
  add('ashimaru-daily-half-premium', 'miyako-drug', 'Ashimaru 半截鞋墊', 'Ashimaru デイリーハーフ プレミアム', '日用品', 2420, '¥2,420（含稅參考）', 'https://www.ashimaru-shop.com/p/search', '橘色包裝；M 24.5–26.5／L 26.5–28.5 cm。原店有貨才買。');
  add('horinishi-shikuwasa', 'miyako-food', 'ほりにし 香檬調味粉', 'ほりにし シークヮーサー', '食品', null, '100g ¥1,200 未稅／¥1,296 含稅', 'https://horinishi.jp/news/', '白標黑蓋；品牌公告連結，非現場庫存。');
  add('aguni-salt-ten-bottles', 'miyako-food', '沖繩方言・粟國島十味鹽組', '沖縄方言 粟国島の塩入り10本セット', '食品', 864, '15g × 10，¥864', 'https://okinawa-miyage.com/products/detail/222', '紅蓋小瓶；JAN 4939669055792。');
  add('issho-mozuku-mekabu-soup', 'miyako-food', '一生食品水雲海帶芽即沖湯', '一生食品 沖縄もずくと芽かぶのとろ〜りスープ', '食品', 1079, '85g ¥1,079（截圖含稅參考）', '', '', '2026-11-28 截圖商品描述與價牌參考；非官方報價。');
  add('shima-togarashi-powder', 'miyako-food', '激辣島辣椒粉', '激辛 島とうがらし 粉（品牌待核）', '食品', null, '', '', '紅蓋綠標。');
  add('yukishio-sand', 'miyako-food', '雪鹽夾心餅乾', '雪塩さんど', '食品', 1200, '6 入 ¥1,200');
  add('yukishio-baum-hard', 'miyako-food', '雪鹽硬式年輪蛋糕', '雪塩ばうむ ハード', '食品', 2000, '¥2,000', '', '原店有貨才買，不跑直營店。');
  add('yukishio-parin-miruman', 'miyako-food', '雪鹽薄餅／牛奶饅頭', '雪塩ぱりん／雪塩みるまん', '食品', null, '¥1,400 起／¥1,200 起');
  add('yukishio-assorted', 'miyako-food', '雪鹽汽水／調味粉／牙膏與皂', '雪塩／imsalt（各品項正式日文待核）', '食品・日用品', null, '', 'https://miyakojima-yukishio.com/', '複合候選；款式與規格待核。');
  add('miyako-mamorukun-goods', 'miyako-food', '宮古島守護君餅乾及小物', '宮古島まもる君（款式待核）', '伴手禮');
  add('montedoll-banana-cake', 'miyako-food', 'Monte Doll 黑糖香蕉蛋糕', 'Monte Doll（正式日文品名待核）', '食品', null, '', 'https://www.montedoll.com/');
  add('chiikawa-orion-mascot', 'naha', '吉伊卡哇 × Orion 吊飾', 'ちいかわ×オリオン マスコット', '角色小物', 2090, '¥2,090／款', 'https://www.parcocity.jp/floorguide/detail/?scd=000440', 'PARCO 3F 風獅爺店；庫存待核。');
  add('chiikawa-okinawa-goods', 'naha', '吉伊卡哇其他沖繩限定小物', 'ちいかわ 沖縄限定（款式待核）', '角色小物');
  add('ryukyu-caramel-sand', 'naha', '琉球黑糖黃豆粉焦糖夾心', '琉球キャラメルサンド 黒糖きな粉', '食品', 1944, '6 入 ¥1,944', '', '首里城外盒；在首里城或商場順路問。');
  add('popmart-crybaby-ocean', 'naha', 'POP MART CRYBABY 海洋系列', 'POP MART CRYBABY（正式日文系列名待核）', '角色小物', null, '', '', 'PARCO 3F；非全系列沖繩獨家。');
  add('suisavon-awamori-soap', 'naha', '首里石鹼泡盛酒粕洗顏皂', '首里石鹸 泡盛酒かす洗顏皂（正式表記待核）', '藥妝', null, '', '', '200g 紀念款，原動線有貨才買。');
  add('freaks-kavu-orion', 'naha', 'FREAK’S STORE × KAVU × Orion 聯名', 'FREAK’S STORE × KAVU × Orion', '服飾', null, '', '', 'PARCO 2F。');
  add('parco-beauty-counters', 'naha', 'KANEBO／RMK／ELIXIR／ORBIS 櫃位候選', 'KANEBO CREAM IN DAY II／RMK デューイーメルト リップカラー／ELIXIR レチノパワー リンクルクリーム ba／ORBIS THE CLEANSING OIL', '藥妝', null, '', '', '依原有櫃位與價差挑選；複合候選，不另跑專櫃。');
  add('muji-assorted', 'naha', '無印水瓶乾燥棒／清潔布／乾洗髮紙巾／護手霜／美容液', '無印良品（各品項正式日文待核）', '日用品', null, '', '', '原動線有店再逛；複合候選。');
  add('threecoins-mini-camera', 'naha', '3COINS 迷你數位相機', '3COINS（正式日文品名待核）', '日用品', null, '', '', '原動線有貨才考慮。');
  add('pengin-ishigaki-rayu', 'ishigaki', '邊銀食堂石垣島辣油', '石垣島ラー油', '食品', 1110, '約 ¥1,110', '', '市區原動線有貨再買。');
  add('royce-ishigaki-potato', 'ishigaki', 'ROYCE’ 石垣鹽洋芋片', 'ROYCE’ 石垣の塩（款式待核）', '食品', 1188, '¥1,188');
  add('royce-ishigaki-chocolate', 'ishigaki', 'ROYCE’ 黑糖／鹽巧克力', 'ROYCE’（正式日文品名待核）', '食品', null, '黑糖 ¥1,350／鹽 ¥918', 'https://www.royce.com/brand/contents/ishigaki/');
  add('ishigaki-local-foods', 'ishigaki', '石垣鹽島堅果／波照間黑糖／島胡椒／鹽布丁', 'ピパーチ（其餘正式日文品名待核）', '食品', null, '', '', '當地食品複合候選；品牌、規格待核。');
  add('familymart-mozuku-zosui', 'passing', '沖繩全家水雲雜炊泡飯', 'もずく雑炊カップ', '食品', null, '', 'https://www.anmar.co.jp/product/もずく雑炊カップ/', '39g；路過才進。');
  add('seven-chiikawa-collab', 'passing', '7-ELEVEN 吉伊卡哇聯名食品／贈品', '7-ELEVEN ちいかわ（各品項正式日文待核）', '食品・角色小物', null, '蛋包飯約 ¥538／拉麵約 ¥497／甜點約 ¥302／芝麻包約 ¥161', '', '研究記錄為 12/3 聯名；活動待核。指定巧克力兩件送吊飾，送完為止；小八墨西哥捲排除沖繩。');
  add('familymart-godiva-ice', 'passing', '全家 GODIVA 限量巧克力蛋糕冰', 'GODIVA（正式日文品名待核）', '食品', 399, '¥399');
  add('misdo-slowpoke-donut', 'passing', 'Mister Donut 呆呆獸甜甜圈', 'Mister Donut（正式日文品名待核）', '食品', 345, '¥345', '', '只在原行程路過有門市才買。');
  add('okinawa-clear-omamori', 'encounter', '透明御守（同款待核）', '美ら海 アクリルクリア御守／琉球透明御守', '伴手禮', 759, '美ら海款 ¥759；其餘待核', 'https://store.shopping.yahoo.co.jp/churaumiokinawa/acrylicomamori.html', '不跑水族館、國際通或達磨寺。');
  add('mensore-color-cup', 'encounter', 'Mensore Okinawa 冰水變色杯', 'Mensore Okinawa（正式日文品名待核）', '伴手禮', null, '', 'https://splashokinawa.com/shop/', 'Splash 同款待核，原店遇到才看，不特地去。');
  add('garden-eel-chopsticks', 'encounter', '花園鰻筷子', 'チンアナゴ・ニシキアナゴ お箸', '日用品', null, '', '', '18cm。');
  add('garden-eel-recorder', 'encounter', '花園鰻直笛', 'アナゴリコーダー', '角色小物', 880, '¥880（截圖參考）');
  add('garden-eel-plush', 'encounter', '花園鰻娃娃／海洋周邊', 'チンアナゴ（正式日文品名待核）', '角色小物', 1650, '娃娃 ¥1,650（截圖參考）；周邊待核');
  add('agu-pig-toy', 'encounter', '阿古豬玩具', 'アグー豚（款式待核）', '角色小物', null, '', '', '曾有超商目擊紀錄，不找特定分店。');
  add('kucha-mask-soap', 'encounter', 'THE KUCHA 泥膜／皂', 'THE KUCHA（各品項正式日文待核）', '藥妝', null, '泥膜 ¥2,980 起／皂 47g ¥990、120g ¥2,280', 'https://thekucha.okinawa/', '原動線遇到才買，不去國際通專賣店。');
  add('pokepeace-secondhand', 'encounter', 'Poképeace 木木梟／動漫二手玩具', 'Poképeace（各品項正式日文待核）', '角色小物', null, '', '', '不去漫畫倉庫或駿河屋特定分店。');
  // 既有收藏四項；依本輪提供的商品描述加入，沒有訂位或私人筆記連結。
  add('umios-crab-flakes-60g', 'miyako-food', 'Umios 紅罐蟹肉 60g', 'まるずわいがに ほぐしみ', '食品', 340, '¥340（提供的參考價，非官方報價）', 'https://www.umios.com/jp/products/product?j=4901901017622', '紅罐 60g；順路找候選。', '本輪提供的既有收藏；官方商品頁核對品名、容量，售價及庫存待現場核對。');
  add('umios-kanimiso-50g', 'miyako-food', 'Umios 黃罐蟹膏蟹肉 50g', 'かにみそ かに肉入り', '食品', null, '', 'https://www.umios.com/jp/products/product?j=4901901248026', '黃罐 50g；順路找候選。', '本輪提供的既有收藏；官方商品頁核對品名，售價及庫存待核。');
  add('sofina-ip-moisture-shot-10g', 'miyako-drug', 'SOFINA iP 高密著保濕精華 10g', 'SOFINA iP うるおい高密着ショット', '藥妝', null, '', 'https://www.kao-kirei.com/ja/official/sofina-ip/products/moisturecareshot/', '10g；順路找候選。', '本輪提供的既有收藏；官方商品頁核對品名與 10g 規格，售價待核。');
  add('purelab-coconut-soap-85g', 'miyako-drug', 'Purélab 初榨椰子油皂 85g', '日文品名待核；Purélab Virgin Coconut Oil Soap', '藥妝', 2728, '¥2,728（截圖含稅參考，非官方）', '', '青綠白盒；原店順路找，品牌、同款包裝需現場再核。', '本輪提供的既有收藏商品描述及截圖參考；無已核官方商品頁，不公開原截圖。');
  window.CruiseShopCatalog = {
    version: '2026-11-29-r6', tripId: 'msc-2026-12', groups, items,
    coverage: { sourceCheckboxes: 48, purchasableRows: 46, instructionRows: 2, existingFavorites: 4 },
    stopGroups: {
      'm-1209-d': ['miyako-food'], 'm-1209-e': ['miyako-drug'], 'm-1209-f': ['miyako-food'],
      'm-1210-c': ['naha'], 'm-1210-d': ['naha'], 'm-1210-l': ['naha'],
      'm-1211-f': ['ishigaki']
    }
  };
})();
