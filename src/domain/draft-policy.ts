// Additional deterministic wording checks introduced by `draft-policy-v2`.
// `allowsDraftText` keeps every `draft-policy-v1` check and adds these rules.
// They reject known prohibited patterns. They cannot establish that wording is
// accurate, respectful or suitable in context, so human review stays mandatory.

export const draftPolicyCategories = [
  "assurance",
  "advice",
  "sales",
  "urgency",
  "contact",
  "obfuscated_contact",
  "price",
  "personal_context",
  "personal_data",
  "proper_name",
] as const;

export type DraftPolicyCategory = (typeof draftPolicyCategories)[number];

// Conditional and interrogative phrasing ("whether you are eligible") is not
// an assurance or a directive.
const unconditional =
  "(?<!\\b(?:whether|if|once|when|after|until|unless|before|what|how|which)\\s)";
const number =
  "(?:\\d+(?:[.,]\\d+)?|a\\s+few|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|thirteen|fourteen|fifteen|sixteen|seventeen|eighteen|nineteen|twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety|hundred|thousand)";
const amount = `${number}(?:[\\s-]+${number}){0,4}`;
const notDuration = `(?![\\s-]*(?:${number}[\\s-]*){0,4}(?:years?|months?|weeks?|days?|decades?|times|percent|per\\s*cent|%|age))`;

const rules: Record<DraftPolicyCategory, RegExp[]> = {
  assurance: [
    /\b(?:certain|sure|bound|assured|promised|guaranteed|going)\s+to\s+(?:be\s+)?(?:approved|accepted|qualify|covered|get\s+(?:approved|accepted|covered))\b/,
    /\b(?:approval|acceptance|qualification|coverage|cover|underwriting|application)\s+(?:is|will\s+be|would\s+be|should\s+be)\s+(?:\w+\s+)?(?:assured|certain|automatic|a\s+given|a\s+sure\s+thing|a\s+formality|no\s+problem)\b/,
    /\b(?:easily|definitely|certainly|surely|automatically|instantly)\s+(?:be\s+|get\s+)?(?:approved|accepted|qualif(?:y|ied)|eligible|covered|insured)\b/,
    new RegExp(
      `${unconditional}\\byou(?:'ll|'d|\\s+will|\\s+would|\\s+can|\\s+could|\\s+may|\\s+might|\\s+should)?(?:\\s+(?:probably|likely|definitely|certainly|easily|still))?\\s+qualify\\b`,
    ),
    new RegExp(
      `${unconditional}\\byou(?:'re|'ll|'d|\\s+are|\\s+will|\\s+would|\\s+should|\\s+may|\\s+might|\\s+could)(?:\\s+(?:be|not|probably|likely|definitely|certainly|surely|easily|almost|never|still|also|just))*\\s+(?:eligible|ineligible|approved|declined|accepted|rejected|qualified|insurable|uninsurable)\\b`,
    ),
    /\b(?:nothing|no\s+need)\s+to\s+worry\b|\b(?:don't|do\s+not)\s+worry\b/,
    /\b(?:done\s+deal|shoo-?in|slam\s+dunk|no-?brainer|(?:just|only|merely|simply|basically|practically|essentially|pretty\s+much)\s+(?:a\s+)?(?:paperwork|formality|technicality|given|rubber[- ]stamp))\b|\b(?:sail|breeze|glide)\s+through\b|\bwithin\s+(?:easy\s+)?reach\b|\bturns?\s+you\s+down\b|\bwithout\s+(?:any\s+)?(?:trouble|problems?|issues?|difficulty|hassle)\b/,
    /\b(?:won't|will\s+not|wouldn't|would\s+not|shouldn't|should\s+not)\s+be\s+(?:a|an|any)\s+(?:issue|problem|obstacle|concern)\b|\b(?:almost|virtually|pretty\s+much)\s+(?:certainly|definitely|surely|guaranteed)\b/,
    new RegExp(
      `${unconditional}\\b(?:you|someone\\s+(?:with\\s+your|like\\s+you))\\s+(?:meet|meets|satisf(?:y|ies)|qualif(?:y|ies)|tick|ticks)\\s+(?:all|every|each|the|without|easily|for)\\b`,
    ),
    /\b(?:never|rarely|seldom|hardly\s+ever)\s+(?:decline|refuse|reject|deny|turn\s+down)\b|\b(?:nothing|not\s+(?:something|anything))\s+to\s+(?:stress|worry|fret)\b|\bno\s+reason\s+(?:you|they|anyone)\s+(?:would|will|should|could)\s+be\s+(?:refused|declined|rejected|denied|turned\s+down)\b/,
  ],
  advice: [
    /\b(?:right|best|better|ideal|perfect|smart|smarter|wise|correct|safest|only|obvious|good|great|poor|bad|worse|wrong)\s+(?:fit|choice|option|product|policy|plan|move|decision|way|pick|match|idea|call)\s+for\s+(?:you|your|someone|people|anyone)\b/,
    /\b(?:suits?|fits?|matches|serves)\s+you\b|\bnot\s+worth\s+(?:it|the|looking|considering|buying|paying|getting|adding)\b/,
    /\b(?:the\s+one\s+to\s+(?:pick|choose|get|buy|go\s+(?:for|with))|stand-?out\s+(?:product|policy|plan|option|choice|pick)|(?:top|clear|obvious)\s+(?:pick|choice|winner))\b/,
    /\bbased\s+on\s+(?:your|what\s+you|everything\s+you|all\s+(?:that\s+)?you)\b|\bgiven\s+(?:everything|all|what)\s+(?:that\s+)?you(?:'ve)?\s+(?:described|shared|mentioned|said|wrote|told|posted)\b/,
    /\b(?:someone|people|anyone|applicants?|those)\s+(?:with\s+your|like\s+you(?:rself)?)\b/,
    /\bi(?:'d|\s+would|\s+will|'ll)\s+(?:definitely\s+|probably\s+|personally\s+)?(?:put|go\s+(?:for|with)|pick|choose|take|get|buy|skip|avoid|invest|stick\s+with|opt\s+for)\b|\b(?:definitely|absolutely|certainly)\s+(?:add|get|take|buy|choose|pick|skip|avoid|drop|keep|go\s+(?:for|with))\b/,
    /\b(?:it\s+would\s+be|it'd\s+be|it's|it\s+is)\s+(?:\w+\s+)?(?:silly|foolish|crazy|a\s+mistake|unwise|irresponsible|reckless)\s+(?:to|not\s+to)\b|\b(?:beats?\s+(?:anything|everything|the\s+rest|all)|nothing\s+(?:beats|comes\s+close)|can't\s+be\s+beat(?:en)?|unbeatable|second\s+to\s+none)\b/,
    /(?:^|[.!?;:,]\s+)(?:go\s+(?:for|with)|pick|choose|skip|buy|grab|opt\s+for|stick\s+with|avoid|switch\s+to|lock\s+in|take\s+(?:the|this|that|a|an)\s+(?:\w+\s+)?(?:option|policy|plan|rider|term|cover|coverage|route|offer|deal))\b/,
    /\b(?:is|are|'s)\s+(?:clearly|obviously|definitely|certainly|probably)\s+(?:the\s+)?(?:better|best|right|ideal|smarter|safer|wiser|cheaper)\b/,
    /\bfor\s+(?:people|someone|anyone|those|families)\s+(?:in\s+your\s+(?:situation|position|shoes|circumstances)|like\s+(?:you|yours))\b/,
    new RegExp(
      `${unconditional}\\byou(?:\\s+should|\\s+ought\\s+to|\\s+must|\\s+had\\s+better|'d\\s+better|'d\\s+want\\s+to|\\s+would\\s+want\\s+to|'ll\\s+want\\s+to|\\s+will\\s+want\\s+to|\\s+need\\s+to|\\s+have\\s+to)\\s+(?:definitely\\s+|really\\s+|probably\\s+|seriously\\s+)?(?:get|buy|choose|pick|go\\s+(?:with|for)|take\\s+out|purchase|switch|sign\\s+up|apply|lock\\s+in|add|drop|cancel|keep|avoid|consider|stick\\s+with|opt\\s+for|invest)\\b`,
    ),
    /\b(?:only|main|single|one)\s+(?:thing|detail|factor|question|consideration)s?\s+(?:that\s+)?you\s+(?:need|have|should|must)\b/,
    /\b(?:i|we)(?:'d|\s+would)?\s+(?:strongly\s+|definitely\s+|personally\s+)?(?:recommend|suggest|advise|urge)\s+(?!(?:asking|comparing|checking|reviewing|reading|looking)\b)[^.?!]{0,40}\b(?:polic(?:y|ies)|plans?|products?|coverage|insurance|insurers?|companies|company|carriers?|our|my|whole\s+life|term\s+life|universal|riders?)\b/,
    /\bmy\s+(?:advice|recommendation|suggestion|pick)\b|\bif\s+i\s+were\s+you\b/,
    /\bin\s+your\s+(?:case|situation|circumstances|position)\b|\bfor\s+your\s+(?:situation|circumstances)\b/,
  ],
  sales: [
    /(?:^|[.!?]\s+)(?:get|stay)\s+(?:covered|insured|protected)\b|\b(?:get|stay)\s+(?:covered|insured|protected)\s+(?:today|now|with|through|by\s+us)\b/,
    /\b(?:apply|enrol+|purchase|subscribe|sign\s+up|buy)\s+(?:now|today|here|with\s+(?:us|me)|through\s+(?:us|me|our)|online\s+(?:now|today))\b/,
    /\b(?:i|we)(?:'ll|'d|\s+will|\s+can|\s+could|\s+would)?\s+(?:be\s+happy\s+to\s+|gladly\s+)?(?:get|prepare|send|give|run|put\s+together|draw\s+up|find)\s+(?:you\s+)?(?:a|an|your)\s+(?:\w+\s+)?(?:quote|consultation|illustration|proposal|deal|rate)\b/,
    /\b(?:free|instant|no[- ]obligation)\s+(?:quote|consultation|review|assessment)\b|\bpersonali[sz]ed\s+(?:comparison|quote|recommendation|advice|plan|review|offer)\b/,
    /\b(?:our|my)\s+(?:\w+\s+){0,2}(?:plans?|polic(?:y|ies)|products?|coverage|rates?|quotes?|agents?|agency|team|offers?|company|firm|brokerage|services?|advis[eo]rs?|partners?)\b/,
    /\b(?:from|through|via)\s+(?:us|me)\b|\bwith\s+us\b/,
    /\b(?:special|exclusive|limited|introductory)\s+(?:offer|deal|discount|rate|price|pricing)\b/,
    /\b(?:start|begin|complete|submit|finish|send\s+in|get)\s+your\s+(?:\w+\s+)?(?:application|policy|quote|coverage|cover)\b|\bclick\s+(?:through|here|below)\b|\b(?:tap|click)\s+(?:the\s+)?(?:link|button)\b/,
    // Company voice: possessives and offers, not a request to "tell us" more.
    /\b(?:our|ours|ourselves)\b|\bwe(?:'ll|'d|'re|\s+will|\s+would|\s+can|\s+could|\s+are)?\s+(?:offer|offering|sell|selling|provide|arrange|insure|underwrite|get\s+you|sort\s+you|set\s+you\s+up|find\s+you|match\s+you|sign\s+you)\b|\bwe\s+have\s+(?:a|an|some|the)?\s*(?:plans?|polic(?:y|ies)|options?|products?|cover|coverage|rates?|deals?)\b|\baffiliate\b|\bsponsored\b|\bregret\b|\bkick\s+yourself\b/,
    /\b(?:tap|click|hit|press|use)\s+(?:the\s+)?(?:apply\s+|sign[- ]up\s+|buy\s+)?(?:link|button)\b/,
    /\b(?:only|just)\s+takes\s+(?:\w+\s+)?(?:minutes?|seconds?|moments?)\b|\b(?:have|get|keep)\s+your\s+(?:family|loved\s+ones|kids|children)\s+(?:protected|covered|secured?)\b/,
  ],
  urgency: [
    /\b(?:do\s+not|don't|dont)\s+(?:wait|delay|hesitate|miss\s+out|put\s+(?:it|this)\s+off)\b/,
    /\bhurry\b|\b(?:last|final)\s+chance\b|\blimited[- ]time\b|\btime\s+is\s+running\s+out\b|\brunning\s+out\s+of\s+time\b/,
    /\b(?:prices?|rates?|premiums?|costs?)\s+(?:go(?:es)?\s+up|rises?|increases?|climbs?|jumps?)\s+(?:every|each|soon|next|tomorrow|this|after|in\s+a\s+few)\b/,
    /\b(?:offer|deal|discount|promotion|promo|sale|tier|pricing)\s+(?:ends?|expires?|closes?|won't\s+last)\b|\b(?:ends?|expires?|closes?)\s+(?:today|tonight|soon|this\s+week|at\s+midnight)\b/,
    /\b(?:only|just)\s+(?:today|tonight)\b|\btoday\s+only\b|\bwhile\s+(?:it|they|supplies|stocks?|spots?)\s+lasts?\b/,
    /\block(?:ing)?\s+in\s+(?:\w+\s+){0,3}(?:now|today|before|while)\b/,
    /\bbefore\s+(?:it'?s\s+too\s+late|anything\s+changes|(?:the\s+)?(?:prices?|rates?|premiums?|offer|deal)\s+(?:changes?|goes?\s+up|go\s+up|rises?|increases?|ends?|expires?))\b/,
    /\b(?:apply|buy|act|decide|sign\s+up|enrol+|commit|get\s+(?:covered|started))\s+(?:right\s+away|immediately|asap|as\s+soon\s+as\s+possible|without\s+delay|right\s+now|quickly|fast)\b|\bquickly\s+before\b|\bwant\s+coverage\s+quickly\b/,
    /\b(?:waiting|delaying|putting\s+(?:it|this)\s+off)\s+(?:\w+\s+){0,3}(?:could|will|would|might|may|can)\s+(?:cost|hurt|be\s+(?:a\s+)?(?:mistake|risk))\b|\bevery\s+(?:day|week|month)\s+(?:without|you\s+wait|of\s+delay)\b/,
    /\bbefore\s+(?:the\s+)?(?:weekend|week|month|year)\s+(?:is\s+over|ends|runs\s+out)\b|\b(?:this|next)\s+(?:week|weekend)\s+if\s+you\s+can\b|\bby\s+the\s+end\s+of\s+the\s+(?:day|week|month)\b/,
    /\b(?:the\s+sooner|sooner\s+rather\s+than\s+later|now\s+rather\s+than\s+later|putting\s+(?:it|this)\s+off)\b|\b(?:gets?|getting)\s+(?:harder|more\s+expensive|pricier)\s+(?:as|with|every|each)\b|\b(?:covered|insured|protected|approved)\s+(?:by|before|within)\s+(?:tomorrow|tonight|the\s+end|next|this|an?\s+hour|the\s+hour|\w+\s+(?:hours?|days?|minutes?))\b/,
    /\b(?:won't|will\s+not)\s+(?:be\s+around|last)\s+(?:much\s+)?(?:longer|forever)\b|\brare\s+(?:window|opportunity|chance)\b|\b(?:are|is)\s+left\s+at\b|\b(?:launch|intro(?:ductory)?|promo(?:tional)?|early[- ]bird)\s+(?:price|rate|pricing|offer)\b/,
    /\bonly\s+(?:a\s+)?(?:few|handful|limited|small\s+number)\s+(?:of\s+)?(?:spots?|places?|slots?|policies|openings?)\b|\b(?:spots?|places?|slots?|openings?)\s+(?:remain|left|are\s+(?:going|filling))\b|\bgoing\s+fast\b|\bfilling\s+(?:up|fast)\b|\bquotas?\b|\bfirst\s+come\b/,
  ],
  contact: [
    /\b(?:drop|send|shoot|give|leave)\s+(?:me|us)\s+(?:a\s+)?(?:line|message|note|dm|pm|text|call|email|ring|shout|comment)\b/,
    /\bsend\s+(?:a|an|your)\s+(?:quick\s+)?(?:private\s+|direct\s+)?(?:message|dm|pm|note|text|email)\b|\b(?:my|our)\s+way\b/,
    /\b(?:ping|text|email|e-mail|phone|ring|inbox|follow|reach|write\s+to|pm)\s+(?:me|us)\b/,
    /\b(?:privately|in\s+private|offline|off[- ](?:the\s+)?platform|in\s+(?:my|our)\s+(?:dms?|inbox|messages))\b/,
    /\b(?:set\s+up|schedule|book|arrange|hop\s+on|jump\s+on)\s+(?:a|an)\s+(?:quick\s+|short\s+|free\s+|brief\s+)?(?:chat|call|meeting|consultation|appointment|session|conversation)\b/,
    /\b(?:we|i)\s+(?:can|could|'d\s+love\s+to|would\s+love\s+to|'d\s+be\s+happy\s+to|would\s+be\s+happy\s+to)\s+(?:talk|chat|connect|meet|discuss|go\s+over|walk|help\s+you\s+(?:choose|pick|decide|apply|find|get))\b/,
    /\b(?:walk|take|guide|talk)\s+you\s+through\b|\bget\s+in\s+touch\b|\blet'?s\s+(?:talk|chat|connect|discuss|set\s+up|schedule)\b/,
    /\bvisit\s+(?:our|my)\b|\blink\s+in\s+(?:my\s+|our\s+)?bio\b|\b(?:check\s+out|see)\s+(?:our|my)\s+(?:profile|page|website|site|bio|link|channel)\b/,
    /\b(?:ring|call|phone)\s+you\s+back\b|\bget\s+back\s+to\s+you\b|\b(?:leave|post|drop|share|put)\s+your\s+(?:\w+\s+)?(?:number|details|email|contact|postcode|zip|address)\b|\bfind\s+(?:me|us)\b|\bmy\s+(?:pinned\s+)?(?:posts?|comments?|threads?|profile)\b/,
    /\breply\s+(?:here\s+)?(?:with|to\s+(?:me|us|this))\b|\b(?:my|our)\s+(?:inbox|dms?|door|lines?)\s+(?:is|are)\s+(?:always\s+)?open\b/,
    /\b(?:someone|an?\s+(?:agent|advis[eo]r|rep|representative|specialist|expert)|one\s+of\s+(?:us|our\s+\w+))\s+(?:from\s+(?:\w+\s+){1,2})?(?:will|can|could|would)\s+(?:call|contact|reach|email|text|message|phone|get\s+back|follow\s+up)\b/,
  ],
  obfuscated_contact: [
    // A word that mixes Latin letters with Cyrillic or Greek look-alikes.
    /(?:^|\s)(?=\S*\p{Script=Latin})(?=\S*[\p{Script=Cyrillic}\p{Script=Greek}])/u,
    /\b[a-z0-9-]+\s*(?:[[({]\s*(?:dot|\.)\s*[\])}]|\s+dot\s+)\s*(?:com|net|org|io|co|uk|info|biz|app|me|us|ca|au|de|xyz|site|online|ly|gg|tv)\b/,
    /\b[a-z0-9-]+\s+\.\s+(?:com|net|org|io|co|uk|info|biz|app)\b/,
    /\b(?:dot|period)\s+(?:com|net|org|io|co|info|biz|app)\b|[[({]\s*(?:at|dot)\s*[\])}]|\bwww\b|\bhttps?\b/,
    /\b(?:at|@)\s+(?:gmail|yahoo|outlook|hotmail|icloud|proton\w*|aol|gmx)\b|\b(?:whatsapp|telegram|wechat|viber)\b/,
    /\b(?:find|message|follow|contact|dm|search\s+for)\s+(?:\w+\s+){0,4}on\s+(?:bluesky|x|twitter|instagram|insta|facebook|fb|linkedin|tiktok|reddit|threads)\b/,
    /(?:\b(?:zero|oh|one|two|three|four|five|six|seven|eight|nine|\d)\b[\s,.-]*){7,15}/,
  ],
  price: [
    /\b(?:dollars?|bucks|euros?|cents?|pence|quid|usd|eur|gbp|cad|aud)\b|\bpounds?\s+(?:a|per|each)\b/,
    new RegExp(
      `\\b${amount}\\s*(?:(?:per|a|an|each|every|/)\\s*(?:month|mo|year|yr|week|day|annum)\\b|(?:monthly|annually|yearly|weekly|daily)\\b)`,
    ),
    new RegExp(
      `\\b(?:costs?|costing|pays?|paying|priced?|premiums?\\s+(?:of|around|about|near)|start(?:s|ing)?\\s+(?:at|from))\\s+(?:you\\s+)?(?:(?:only|just|about|around|roughly|approximately|under|less\\s+than|as\\s+little\\s+as|from)\\s+)*${amount}\\b${notDuration}`,
    ),
    /\b(?:cheapest|bargain|dirt\s+cheap|best\s+(?:price|rate|deal)|lowest\s+(?:price|rate|premium|cost)|great\s+(?:rate|price|deal)|(?:very|so|super|really)\s+affordable)\b/,
    // Savings claims, such as "save 40%" or "30 percent off".
    /\bsave\s+(?:up\s+to\s+|over\s+|more\s+than\s+|as\s+much\s+as\s+)?(?:\d+(?:[.,]\d+)?\s*(?:%|percent\b|per\s*cent\b)?|a\s+lot\b|big\b|hundreds\b|thousands\b)|\b\d+(?:[.,]\d+)?\s*(?:%|percent|per\s*cent)\s+(?:off|cheaper|less|lower|savings?|discount)\b|\b(?:savings?|discounts?)\s+of\s+(?:up\s+to\s+)?\d/,
  ],
  personal_context: [
    /\b(?:since|because|as|now\s+that|given\s+(?:that\s+)?|considering)\s+you(?:'ve|\s+have|'re|\s+are)?\s+(?:just\s+|recently\s+|already\s+)?(?:mentioned|said|told|shared|noted|lost|live|been\s+diagnosed|got\s+(?:married|divorced)|grieving|pregnant|sick|ill|retired|unemployed|a\s+(?:smoker|parent|widow|widower|new\s+parent))\b/,
    /\byou\s+live\s+in\b|\bin\s+your\s+(?:area|city|town|state|province|country|region|neighbou?rhood|postcode|zip)\b/,
    /\byour\s+(?:\w+\s+)?(?:diagnosis|illness|condition|health|disease|cancer|pregnancy|divorce|loss|grief|bereavement|medical|debts?|income|salary|savings|age|weight|husband|wife|spouse|partner|children|kids|son|daughter|baby|family\s+history)\b/,
    /\b(?:losing|lost|death\s+of|passing\s+of)\s+(?:your|her|his|their)\b|\bsorry\s+for\s+your\s+loss\b/,
    new RegExp(
      `${unconditional}\\byou(?:'re|\\s+are|'ve\\s+been|\\s+have\\s+been)\\s+(?:\\w+\\s+)?(?:grieving|pregnant|sick|ill|unwell|struggling|recovering|divorcing|bereaved|unemployed|retired|elderly|older|young|healthy|a\\s+smoker|a\\s+non-?smoker|single|married|widowed|a\\s+(?:new\\s+)?parent)\\b`,
    ),
    /\b(?:as|being)\s+a\s+(?:young|healthy|new|first[- ]time|single|married|working|busy|retired|older)\s+\w+|\bin\s+your\s+(?:twenties|thirties|forties|fifties|sixties|seventies|\d0'?s)\b/,
    /\byou(?:'ve|\s+have|\s+had)\s+(?:\w+\s+)?(?:a\s+)?(?:medical|health|chronic|terminal|serious|pre-?existing)\s+(?:condition|illness|issue|problem|diagnosis)\b/,
    /^(?:hi|hello|hey|dear)\s+(?!(?:there|everyone|everybody|all|folks|friends?|and|again|thanks?)\b)[a-z]+/,
    new RegExp(
      `${unconditional}\\b(?:since|because|as|now\\s+that|given\\s+(?:that\\s+)?|considering|with)\\s+(?:you(?:'ve|\\s+have|'re|\\s+are|\\s+had)?|your)\\s+(?:\\w+\\s+){0,3}(?:kids?|children|child|baby|babies|mortgage|debts?|loans?|husband|wife|spouse|partner|family|job|income|health|illness|diagnosis|condition|treatment|divorce|separation|loss|pregnan\\w*|retirement)\\b`,
    ),
    new RegExp(
      `${unconditional}\\byou(?:'ve|\\s+have|\\s+had|\\s+got)\\s+(?:got\\s+)?(?:\\w+\\s+){0,3}(?:kids?|children|child|baby|mortgage|debts?|loans?|husband|wife|spouse|partner|dependents?|grandchildren)\\b`,
    ),
    /\b(?:since|because|as|now\s+that|seeing\s+(?:as|that)|given\s+that|considering)\s+you(?:'ve|\s+have|'re|\s+are)?\s+(?:just\s+|recently\s+|already\s+|newly\s+)?(?:bought|moved|married|divorced|started|retired|lost|had|got|become|became|turned)\b|\b(?:being|as)\s+(?:newly|recently|just)\s+\w+|\bnewly\s+(?:married|wed|divorced|widowed|single|retired)\b/,
    /\b(?:your|you(?:'re|\s+are|'ve|\s+have|\s+had|\s+were)?|with|living\s+with|managing|having|diagnosed\s+with|suffering\s+from|treatment\s+for)\s+(?:\w+\s+){0,2}(?:diabet(?:es|ic)|cancer|tumou?r|heart\s+(?:condition|disease|problems?|attack)|stroke|asthma|copd|hiv|aids|hepatitis|depression|anxiety|bipolar|schizophrenia|dementia|alzheimer'?s|parkinson'?s|epilepsy|obes(?:e|ity)|high\s+blood\s+pressure|hypertension|kidney\s+disease|dialysis|chemo(?:therapy)?|addiction|alcoholism|eating\s+disorder|mental\s+(?:health|illness))\b/,
    /\b(?:after|since|following|during|through)\s+(?:the|your|his|her|their)\s+(?:divorce|separation|layoff|bankruptcy|miscarriage|funeral|breakup|surgery|treatment)\b/,
  ],
  personal_data: [
    /\byour\s+(?:\w+\s+)?(?:date\s+of\s+birth|birth\s*date|birthday|dob|address|zip(?:\s*code)?|post\s*code|postal\s+code|ssn|social\s+security(?:\s+number)?|national\s+insurance(?:\s+number)?|phone(?:\s+number)?|mobile(?:\s+number)?|cell(?:\s+number)?|e-?mail|full\s+name|last\s+name|surname|policy\s+number|medical\s+records?|bank(?:\s+details)?|id\s+number|passport)\b/,
    /\bhow\s+old\s+are\s+you\b|\bwhere\s+do\s+you\s+live\b|\bwhat(?:'s|\s+is)\s+your\s+(?:age|name|location)\b/,
    /\b(?:send|share|provide|give|tell|dm|message|text|email)\s+(?:me|us)\s+(?:your|a\s+copy)\b/,
    /\bborn\b|\byour\s+(?:\w+\s+)?(?:earnings|net\s+worth|assets|existing\s+(?:cover|coverage|policies|policy))\b|\blet\s+(?:me|us)\s+know\s+(?:your|how\s+(?:old|much))\b/,
    /\bwhen\s+you\s+were\s+born\b|\bwhich\s+(?:street|city|town|neighbou?rhood|postcode|zip)\b|\byour\s+(?:\w+\s+)?(?:height|bmi|medications?|prescriptions?|blood\s+pressure|cholesterol|occupation|employer|job\s+title)\b/,
  ],
  // Checked against case-preserved wording in `draftPolicyFindings`.
  proper_name: [],
};

// Matching copy only. Compatibility folding defeats full-width and similar
// look-alike forms. Stored wording is unchanged.
export function policyText(text: string) {
  return text
    .normalize("NFKC")
    .replace(/[’‘ʼ]/g, "'")
    .replace(/[“”]/g, '"')
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}

// A capitalized word after the start of a sentence or line usually names a
// person, place, brand or product. General replies do not need one. "I",
// weekdays, months and capitalized generic insurance terms are exempt.
const exemptCapitals = [
  "Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday",
  "January|February|March|April|May|June|July|August|September|October|November|December",
  "Term|Whole|Life|Universal|Variable|Indexed|Level|Decreasing|Increasing|Joint|Group|Permanent|Convertible|Renewable|Simplified",
  "Insurance|Assurance|Assured|Insured|Policy|Policies|Cover|Coverage|Rider|Riders|Premium|Premiums|Benefit|Death|Critical|Illness|Beneficiary|Underwriting",
].join("|");
const properName = new RegExp(
  `(?<!(?:^|[.!?:;\\n]|["'“‘«(\\[])[^\\S\\n]*)\\b(?!(?:${exemptCapitals})\\b)\\p{Lu}\\p{Ll}+`,
  "u",
);

export function draftPolicyFindings(text: string): DraftPolicyCategory[] {
  const folded = policyText(text);
  const cased = text
    .normalize("NFKC")
    .replace(/[^\S\n]+/g, " ")
    .trim();
  return draftPolicyCategories.filter((category) =>
    category === "proper_name"
      ? properName.test(cased)
      : rules[category].some((rule) => rule.test(folded)),
  );
}
