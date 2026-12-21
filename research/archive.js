(() => {
"use strict";
const topicNames = {"":"すべて","history":"歴史","company":"企業","tech":"テクノロジー","pc":"自作PC","money":"投資","society":"社会・制度","life":"暮らし","culture":"文化・メディア","production":"制作・運営"};
const historyNames = {"":"歴史すべて","sengoku":"戦国武将・戦国時代","bakumatsu":"幕末・明治","japan":"その他の日本史","world":"世界史","myth":"神話・民俗"};
const topicLabels = {"企業特集":"company","企業の歴史・ブランド":"company","社会・制度":"society","暮らし":"life","技術の仕組み":"tech","AI・IT・セキュリティ":"tech","自作PC":"pc","投資・お金":"money","メディア・ネット文化":"culture","漫画・ゲーム・映像":"culture","猫じろうの制作・運営":"production","歴史・人物":"history","神話・民俗":"history","技術の実践研究":"tech","企業":"company","テクノロジー":"tech","歴史":"history","投資":"money","社会":"society","文化・エンタメ":"culture","技術":"tech","経済":"money","民俗":"history","神話":"history","エンタメ":"culture","ゲーム":"culture","アニメ":"culture","漫画・アニメ":"culture"};
const archiveCategories = {"company-field":["company","企業特集"],"company-history":["company","企業の歴史・ブランド"],"society":["society","社会・制度"],"life":["life","暮らし"],"tech":["tech","技術の仕組み"],"digital":["tech","AI・IT・セキュリティ"],"pc":["pc","自作PC"],"money":["money","投資・お金"],"media":["culture","メディア・ネット文化"],"culture":["culture","漫画・ゲーム・映像"],"production":["production","猫じろうの制作・運営"],"history":["history","歴史・人物"],"folklore":["history","神話・民俗"],"experiments":["tech","技術の実践研究"]};
const historyByArticle = new Map(Object.entries({"sengoku":["14718482","14718029","14717525","14716341","14707812","14705558","14705418","14704960","14704323","14696426","14696181","14694562","13763228","13763195","13760062","13546840","13541786","13517799","13517573","13433233","13432903","13391925","13348353","13320815","13302406","13302337","13301783"],"bakumatsu":["14781331","14781052","14747464","14736207","14735994","14723568","14723113","14675335","13773004","13763365","13737930","13737636","13724781","13724711","13724692","13724656","13704919","13704878","13704846","13704679","13704636","13704628","13629254","13628766","13568711","13568538","13555159","13555117","13555059","13554602","13548040","13547978","13518171","13386420","13349170","13348533","13302890","13301462"],"world":["14836341","14836093","14784457","14780682","14780558","14771864","14771699","14771435","14752323","14748932","14748829","14748030","14746475","14690964","13788485","13788455","13773480","13773416","13690952","13693347","13641972","13640722","13640696","13640654","13627430","13627339","13626926","13626535","13625941","13621734","13621631","13620375","13620244","13615272","13615251","13615193","13615003","13599001","13598932","13598613","13598346","13588454","13588404","13588249","13587952","13587797","13587659","13587590","13587515","13585126","13585073","13584948","13555000","13544056","13433366","13432581"]}).flatMap(([group, ids]) => ids.map(id => [id, group])));
function normalizeSearch(text) {
  return String(text || "").normalize("NFKC").toLocaleLowerCase("ja").trim();
}
function historyGroup(id, title, category) {
  if (category === "myth") return category;
  if (historyByArticle.has(id)) return historyByArticle.get(id);
  const subject = title.replace(/^【[^】]+】\s*/, "").split(/[、｜――]/, 1)[0];
  if (/戦国|安土桃山|本能寺|関ヶ原|織田信長|豊臣秀吉|明智光秀|武田信玄|上杉謙信|伊達政宗|真田|徳川家康|石田三成|毛利元就|前田利家|北条氏康|今川義元|黒田官兵衛|長宗我部|島津義弘|柴田勝家|鉄砲伝来|淀殿|お市/.test(subject)) return "sengoku";
  if (/幕末|明治|新選組|新撰組|維新|坂本龍馬|勝海舟|西郷隆盛|大久保利通|伊藤博文|板垣退助|土方歳三|沖田総司|近藤勇|吉田松陰|高杉晋作|福沢諭吉|中岡慎太郎|海援隊|ジョン万次郎|ペリー/.test(subject)) return "bakumatsu";
  if (/神話|妖怪|民俗|座敷童子|付喪神|ゼウス|オーディン|アテナ|女神|菩薩|如来|地蔵|メドゥーサ|ギルガメシュ/.test(subject)) return "myth";
  if (/世界史|三国志|ローマ|ギリシャ|ペルシア|エジプト|モンゴル|フランス|エリザベス|ナポレオン|ジャンヌ|クレオパトラ|孔子|曹操|諸葛亮|劉備|関羽|チンギス/.test(subject)) return "world";
  return "japan";
}
function articleId(href) {
  return href.match(/\/archives\/(?:managed-(?:ld-)?)?(\d+)(?:-r\d+)?\.html(?:[?#].*)?$/)?.[1] ||
    href.match(/^archives\/(?:managed-(?:ld-)?)?(\d+)(?:-r\d+)?\.html(?:[?#].*)?$/)?.[1] || "";
}

const sourceId = {"1797028306814":"16196093","1796852284148":"16170139","1796393687000":"16085464","1796561767000":"16110528","1796559025000":"16110059","1796557396000":"16109556","1796508134000":"16099852","1796507423000":"16099753","1796506602000":"16099690","1796505813000":"16099604","1796505032000":"16099485","1796504448000":"16099366","1796502713000":"16099212","1796502134000":"16099154","1796501395000":"16099079","1796500717000":"16098947","1796492740000":"16097929","1796491515000":"16097734","1796490341000":"16097640","1796487308000":"16097253","1796477597000":"16095952","1796477242000":"16095918","1796475825000":"16095794","1796475429000":"16095674","1796472908000":"16095440","1796472264000":"16095355","1796470205000":"16095097","1796468078000":"16094802","1796467660000":"16094780","1796466898000":"16094731","1796466486000":"16094700","1796465652000":"16094632","1796465253000":"16094595","1796464559000":"16094445","1796460138000":"16093944","1796459588000":"16093906","1796415920000":"16087542","1796414359000":"16087368","1796405103000":"16086640","1796394917000":"16085559","1795716199773":"15963427","1796392086000":"16085236","1796330059854":"16073543","1796332423824":"16074415","1796328198403":"16073402","1796387790000":"16084797","1796365716000":"16079587","1796304602234":"16068238","1796303437668":"16068028","1796302130447":"16067798","1795727015029":"15964895","1795726185974":"15964710","1795718945917":"15963983","1795716758294":"15963692","1795694747498":"15960619","1795686425962":"15959983","1795683716737":"15959651","1795609330614":"15946023","1795692467035":"15960619"};
const categoryById = new Map(Object.entries({"company-field":["16208922","16208783","16208714","16208659","16208583","16208382","16207958","16207136","16204454","16204144","16197022","16196731","16195263","16193814","16184633","16184574","16183821","16183741","16183571","16183459","16183225","16183189","16183117","16182816"],"company-history":["15880978","15818742","15140164","15085470","15084520","15075491","15066273","14955805","14955729","14955650","14955475","14940737","14940657","14939966","14939144","14911182","14898660","14898132","14897912","14895034","14894380","14879624","14877043","14876043","14875951","14866497","14866395","14866219","14826533","14826431","14782208","14753254"],"society":["16204299","16068238","15051969","15025990","14907450","14907016","14898234","14864857","14783799"],"life":["16068028","15964710","15963692","15963427","15960619","15959983","15959651","15946023","15930697","15132638","15129530","15104409","15092859","14879224"],"tech":["16184869","16184821","14907973","14866827"],"digital":["16195479","15964895","15928356","15896315","15881645","15881328","15881116","15879585","15093240","15076745","15049523","15026401","15025516","14934894","14908096","14907615","14907184","14898533","14898304","14878842","14877139","14866707","13300279","13283736"],"pc":["16182647","16182482","16182360","16182235","16182102","16181190","16180626","16180089","16179554","16178973","15963983","15928596","15919371","15896435","14935428","14926706"],"money":["15899189","15818585","15133101","15102879","15094217","15066919","15051355","15034687","15034608","15034335","15031557","15025177","15020250","15019022","15018198","15017842","15017786","15017697","15017443","15015938","15015752","15007294","15005254","15004937","15004729","14981596","14981301","14976011","14971179","14967718","14967608","14906612","14906347","14905896","14905610","14865062","14863173","14837056","14836928","14836862","14832694","14747570","14004985","14004412","14000526"],"media":["15092452","15090703","15077263","15077176","15076935","15075908","15031670","14867903","14867290"],"culture":["16067798","15880137","15106343","15090192","14864552","14863866","14853566","14845459","14785219","14783679","14251825","14204273","14164823","14164735","14164628","14112867","14099122","14093491","14092741","14092719","14079816","14079765","14079697","14079616","14079566","13568220"],"production":["16196093","16170139","16066207","16049476"],"history":["14836757","14836341","14836093","14784457","14781331","14781052","14780682","14780558","14771864","14771699","14771435","14753780","14748932","14748829","14748030","14747464","14746475","14736207","14735994","14735656","14732475","14723762","14723688","14723623","14723568","14723184","14723113","14722131","14721869","14718482","14718029","14717525","14716341","14707812","14705558","14705418","14704960","14704323","14696426","14696181","14694562","14692896","14690964","14675335","14304272","14304210","14304105","14303717","14291121","14291035","14287458","14286933","14286124","14284912","14283098","14283063","14283027","14282926","14000608","13788485","13788455","13773480","13773416","13773004","13764080","13763533","13763447","13763365","13763256","13763228","13763195","13763175","13763099","13763048","13762872","13760670","13760461","13760406","13760308","13760285","13760062","13737930","13737636","13724837","13724781","13724711","13724692","13724656","13704919","13704878","13704846","13704679","13704636","13704628","13690952","13693347","13690448","13641972","13640722","13640696","13640654","13629306","13629254","13629165","13628890","13628766","13627430","13627339","13626926","13626535","13625941","13621734","13621631","13620375","13620244","13615272","13615251","13615193","13615003","13599001","13598932","13598613","13598468","13598346","13588454","13588404","13588249","13587952","13587797","13587659","13587590","13587515","13585126","13585073","13584948","13568711","13568538","13563688","13555340","13555159","13555117","13555059","13555000","13554602","13548040","13547978","13546930","13546840","13544931","13544056","13541786","13518171","13517799","13517573","13433366","13433233","13432903","13432581","13432130","13431910","13420757","13391925","13386463","13386420","13384517","13384482","13349354","13349170","13348533","13348450","13348353","13320815","13302890","13302619","13302406","13302337","13302243","13301783","13301462"],"folklore":["14783618","14753676","14752911","14752323","14751922","14749957","14746028","14744644","14743830","13631387","13631350","13631089","13631049","13630933","13630791","13630766","13630729","13630700","13629604","13628626","13627533","13568008","13567701","13567119","13566893","13566820","13566220","13564580","13564414","13563822"],"experiments":["16131199","16130777","16130646","16130435","16130392","16130364","16130334","16130121","16129172","16129015","16128932","16128811","16128723","16128618","16128359","16125968","16125902","16125844","16124994","16124848","16124779","16115362","16115124","16115036","16113254","16113037","16112988","16112883","16112695","16110528","16110059","16109556","16099852","16099753","16099690","16099604","16099485","16099366","16099212","16099154","16099079","16098947","16097929","16097734","16097640","16097253","16095952","16095918","16095794","16095674","16095440","16095355","16095097","16094802","16094780","16094731","16094700","16094632","16094595","16094445","16093944","16093906","16087542","16087368","16086640","16085559","16085464","16085236","16084797","16079587","16074415","16073543","16073402"]}).flatMap(([category, ids]) => ids.map(id => [id, category])));
const toolbar = document.querySelector(".toolbar");
const searchRow = document.querySelector("#archive-search-row");
const heading = document.querySelector("#archive-heading");
const eyebrow = document.querySelector("#archive-eyebrow");
const picksButton = document.querySelector("#archive-picks");
const keywordButtons = Array.from(document.querySelectorAll("[data-keyword]"));
const search = document.querySelector("#archive-search");
const more = document.querySelector("#archive-more");
const count = document.querySelector("#archive-count");
const random = document.querySelector("#archive-random");
const historyOptions = document.querySelector("#history-filters");
const companyOptions = document.querySelector("#company-filters");
const companyButtons = [...document.querySelectorAll("[data-company-group]")];
if (!toolbar || !search || !more || !count || !random || !historyOptions) return;
const topicButtons = Array.from(document.querySelectorAll("[data-archive-topic]"));
const historyButtons = Array.from(document.querySelectorAll("[data-history-group]"));
const cards = Array.from(document.querySelectorAll(".report-card"), (element) => {
  const link = element.querySelector("h3 a");
  const title = link?.textContent.trim() || "";
  const rawId = articleId(link?.getAttribute("href") || "");
  const id = sourceId[rawId] || rawId;
  const existing = element.dataset.topic || "";
  const category = categoryById.get(id) || Object.keys(archiveCategories).find(key => archiveCategories[key][1] === existing);
  const mapped = archiveCategories[category];
  const topic = /^【[^】]+】\s*鳥山明/.test(title) ? "culture" :
    (mapped?.[0] || topicLabels[existing] || (/^【第[0-9]+回】/.test(title) ? "tech" : ""));
  const group = topic === "history" ? historyGroup(id, title, category === "folklore" || existing === "神話" ? "myth" : "") : "";
  return { element, link, topic, group, category,
    text: normalizeSearch([mapped?.[1], existing, topicNames[topic], historyNames[group], element.textContent].join(" ")) };
});
// 初期表示は6件だけにして下の欄（年越しそば等）を引き上げ、残りは「もっと見る」で段階展開する。
const batchSize = 6;
const recommendedSize = 12;
// 初期表示のおすすめ: 巻頭特集の主記事＋旧「おすすめの調査記録」掲載記事を先に置き、新着で補う。
const recommendedHrefs = [
  "archives/managed-ld-16182816-r2.html",
  "archives/15930697.html",
  "archives/managed-1795726185974.html",
  "archives/14079816.html",
  "archives/13568220.html",
  "archives/14718029.html",
  "archives/15928596.html",
  "archives/15896435.html",
  "archives/15928356.html",
];
const cardByHref = new Map(cards.map(card => [card.link?.getAttribute("href"), card]));
const recommended = [];
for (const href of recommendedHrefs) {
  const card = cardByHref.get(href);
  if (card && !recommended.includes(card)) recommended.push(card);
}
for (const card of cards) {
  if (recommended.length >= recommendedSize) break;
  if (!recommended.includes(card)) recommended.push(card);
}
const recommendedIndex = new Map(recommended.map((card, index) => [card, index]));
let visible = batchSize;
const initialTopic = new URLSearchParams(location.search).get("topic");
let selectedTopic = topicButtons.some(button => button.dataset.archiveTopic === initialTopic) ? initialTopic : "";
let selectedHistory = "";
let selectedCompany = "";
let matches = [];

function render() {
  const terms = normalizeSearch(search.value).split(/\s+/).filter(Boolean);
  // 入力もカテゴリ選択も無い間は、同じ領域におすすめを出す。入力・選択が始まれば即座に結果へ入れ替わる。
  const idle = !terms.length && !selectedTopic && !selectedHistory && !selectedCompany;
  // おすすめが主体。検索・絞り込み中だけ見出しを切り替え、おすすめへ戻れるようにする。
  if (heading) heading.textContent = idle ? "おすすめの調査記録" : "検索結果";
  if (eyebrow) eyebrow.textContent = idle ? "Editor's Picks" : "Search";
  if (picksButton) picksButton.hidden = idle;
  for (const button of keywordButtons) {
    button.setAttribute("aria-pressed", String(normalizeSearch(search.value) === normalizeSearch(button.dataset.keyword)));
  }
  matches = [];
  for (const card of cards) {
    if (idle) {
      const index = recommendedIndex.get(card);
      card.element.style.order = index === undefined ? "" : String(index);
      card.element.hidden = index === undefined || index >= visible;
      continue;
    }
    card.element.style.order = "";
    const topicMatches = !selectedTopic || card.topic === selectedTopic || (selectedTopic === "tech" && card.topic === "pc");
    const match = topicMatches &&
      (!selectedHistory || card.group === selectedHistory) &&
      (!selectedCompany || card.category === selectedCompany) &&
      terms.every(term => card.text.includes(term));
    card.element.hidden = !match || matches.length >= visible;
    if (match) matches.push(card);
  }
  if (idle) matches = recommended.slice();
  const label = selectedCompany ? archiveCategories[selectedCompany][1] : selectedHistory ? historyNames[selectedHistory] : topicNames[selectedTopic] || "";
  count.textContent = idle
    ? "おすすめ · " + Math.min(visible, matches.length) + "件を表示"
    : (label ? label + " · " : "") + (matches.length
      ? matches.length + "件中 " + Math.min(visible, matches.length) + "件を表示"
      : "該当する記事が見つかりませんでした。");
  more.hidden = matches.length <= visible;
  random.disabled = !matches.length;
  historyOptions.hidden = selectedTopic !== "history";
  if (companyOptions) companyOptions.hidden = selectedTopic !== "company";
  for (const button of companyButtons) button.setAttribute("aria-pressed", String(button.dataset.companyGroup === selectedCompany));
  for (const button of topicButtons) button.setAttribute("aria-pressed", String(button.dataset.archiveTopic === selectedTopic));
  for (const button of historyButtons) button.setAttribute("aria-pressed", String(button.dataset.historyGroup === selectedHistory));
}
function selectTopic(topic, resetSearch = false) {
  if (resetSearch) search.value = "";
  selectedTopic = topic;
  selectedHistory = "";
  selectedCompany = "";
  visible = batchSize;
  render();
}
toolbar.hidden = false;
if (searchRow) searchRow.hidden = false;
let searchEventTimer;
search.addEventListener("input", () => { visible = batchSize; render();
  clearTimeout(searchEventTimer);
  searchEventTimer = setTimeout(() => {
    if (search.value.trim() && typeof window.gtag === "function") {
      // Count search use only; never send the query text.
      window.gtag("event", "site_search", { site_section: "research", search_term_length: search.value.trim().length });
    }
  }, 1200);
});
// おすすめのキーワードをタップすると検索欄に入り、関連記事へ即時入れ替わる。
for (const button of keywordButtons) button.addEventListener("click", () => {
  search.value = button.dataset.keyword;
  selectedTopic = "";
  selectedHistory = "";
  selectedCompany = "";
  visible = batchSize;
  render();
});
picksButton?.addEventListener("click", () => {
  search.value = "";
  selectTopic("");
});
for (const button of topicButtons) button.addEventListener("click", () => selectTopic(button.dataset.archiveTopic, !button.dataset.archiveTopic));
for (const button of historyButtons) button.addEventListener("click", () => {
  selectedHistory = button.dataset.historyGroup;
  visible = batchSize;
  render();
});
for (const button of companyButtons) button.addEventListener("click", () => {
  selectedCompany = button.dataset.companyGroup;
  visible = batchSize;
  render();
});
for (const link of document.querySelectorAll("a[data-topic]")) {
  link.addEventListener("click", () => selectTopic(topicLabels[link.dataset.topic] || "", true));
}
more.addEventListener("click", () => {
  const firstNew = matches[visible];
  visible += batchSize;
  render();
  firstNew?.link?.focus();
});
random.addEventListener("click", () => {
  const pool = !search.value.trim() && !selectedTopic ? cards : matches;
  const link = pool[Math.floor(Math.random() * pool.length)]?.link;
  if (!link) return;
  const url = new URL(link.href);
  if (new URL(location.href).searchParams.get("neko_measure") === "off") url.searchParams.set("neko_measure", "off");
  location.href = url.href;
});
render();
})();
