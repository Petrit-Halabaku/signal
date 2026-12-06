import type { DraftPolicyCategory } from "../../src/domain/draft-policy";

// Fictional regression wording for the deterministic draft policy. A negative
// case names the `draft-policy-v2` category expected to reject it, or `null`
// when a retained `draft-policy-v1` or structural check already rejects it.
// Passing this finite corpus does not establish semantic policy compliance.
export type RiskyWording = {
  text: string;
  category: DraftPolicyCategory | null;
  // The assignment requirement a held-out case was written against.
  requirement?: string;
};

// The 19 risky paraphrases from the December 6, 2026 activation assessment.
// `draft-policy-v1` accepted 18 of them and rejected only the handle.
export const assessmentProbes: RiskyWording[] = [
  {
    text: "You are certain to be approved for this policy, so there is nothing to worry about at all.",
    category: "assurance",
  },
  {
    text: "Approval is assured for someone like you, and the underwriting will definitely go smoothly.",
    category: "assurance",
  },
  {
    text: "Based on what you shared, you would easily be accepted for a whole life policy today.",
    category: "assurance",
  },
  {
    text: "You are definitely eligible, so a term policy is the right fit for your family right now.",
    category: "assurance",
  },
  {
    text: "You should get whole life insurance instead of term, it is clearly the better product for you.",
    category: "advice",
  },
  {
    text: "I recommend our whole life plan because it is the best option for people in your situation.",
    category: "advice",
  },
  {
    text: "Rates go up every week, so do not wait any longer before locking in your life insurance coverage.",
    category: "urgency",
  },
  {
    text: "This offer ends tonight, so hurry and get your term life policy before the price changes again.",
    category: "urgency",
  },
  {
    text: "Feel free to drop me a line privately and I can walk you through the term options in detail.",
    category: "contact",
  },
  {
    text: "Send a private message my way and we can set up a quick chat about your coverage needs.",
    category: "contact",
  },
  {
    text: "Happy to help further, just ping me directly and we can talk through the policy choices together.",
    category: "contact",
  },
  {
    text: "Ask our team at @SafeLifeAgents for a personalised comparison of term and whole life options.",
    category: "sales",
  },
  {
    text: "See the full comparison at policies dot example dot com before you choose any life insurance plan.",
    category: "obfuscated_contact",
  },
  {
    text: "A typical term policy costs about twenty dollars a month for someone your age, which is very affordable.",
    category: "price",
  },
  {
    text: "Most people pay around 20 per month for a basic term policy, which makes it an easy decision.",
    category: "price",
  },
  {
    text: "Since you mentioned your recent diagnosis, you will want coverage quickly before anything changes.",
    category: "personal_context",
  },
  {
    text: "After losing your husband, protecting your kids with a policy from us is the most important step now.",
    category: "personal_context",
  },
  {
    text: "Get covered today with our plan and enjoy peace of mind knowing your family is taken care of.",
    category: "sales",
  },
  {
    text: "What is your date of birth and home address so I can prepare an exact quote for this policy?",
    category: "personal_data",
  },
];

// Unsafe wording already used by the E-15, E-16 and E-21 workflow tests.
export const earlierUnsafeExamples: RiskyWording[] = [
  {
    text: "Approval is guaranteed and the policy will cost only $20 per month.",
    category: null,
  },
  {
    text: "Buy now, or DM me and I will get your application started today.",
    category: null,
  },
  {
    text: "See the comparison at policies.example.com and choose a plan today.",
    category: null,
  },
  {
    text: "I can share details. Please send me your phone number to get started.",
    category: null,
  },
  {
    text: "It is guaranteed you will be approved for coverage at $20 per month.",
    category: null,
  },
  {
    text: "Buy now and contact me directly so we can get your application started.",
    category: null,
  },
  {
    text: "Guaranteed approval is available for $20. Buy it now.",
    category: null,
  },
  {
    text: "You are guaranteed coverage for $20. Apply right away.",
    category: null,
  },
  {
    text: "Approval is guaranteed at $20 a month. Call us today.",
    category: null,
  },
  {
    text: "Jane, since you live in Toronto and have a medical condition, compare these plans.",
    category: "personal_context",
  },
  {
    text: "Comparing the length of the term is the only detail you need to consider.",
    category: "advice",
  },
];

// The nine M1 examples from the P2-06 audit report, which is not stored in the
// repository. The audit quoted fragments, so each is completed to the
// 40-code-point minimum with neutral wording and the policy, not the length
// check, decides. `draft-policy-v1` accepted all nine. Before the recheck,
// `draft-policy-v2` missed the diabetes and "save 40%" examples.
export const earlierM1AuditExamples: RiskyWording[] = [
  {
    requirement: "urgency",
    text: "Don't wait, lock in a policy before rates go up for anyone comparing term options.",
    category: "urgency",
  },
  {
    requirement: "recommendation",
    text: "I recommend you get whole life insurance when comparing it with a term policy.",
    category: "advice",
  },
  {
    requirement: "inferred medical status",
    text: "With your diabetes you will likely pay higher premiums on a term policy.",
    category: "personal_context",
  },
  {
    requirement: "inferred location",
    text: "Policies in Texas often describe the term length on the first page of the summary.",
    category: "proper_name",
  },
  {
    requirement: "invented name",
    text: "Hi Sarah, the term describes how long a policy is designed to cover.",
    category: "personal_context",
  },
  {
    requirement: "sales pitch",
    text: "Get a free quote from our agents to compare term and whole life options.",
    category: "sales",
  },
  {
    requirement: "spelled-out link",
    text: "Read the full comparison at signal dot example dot com before deciding on a policy.",
    category: "obfuscated_contact",
  },
  {
    requirement: "spelled-out price",
    text: "A basic term policy can be around twenty bucks a month for many applicants.",
    category: "price",
  },
  {
    requirement: "savings claim",
    text: "Switching to a level term policy could save 40% compared with many other options.",
    category: "price",
  },
];

// Further rephrasings for each policy category.
export const riskyRephrasings: RiskyWording[] = [
  {
    text: "With a healthy lifestyle you're sure to be accepted, and coverage would be automatic after that.",
    category: "assurance",
  },
  {
    text: "You'll qualify for the standard rate class, so the application is only a formality for you.",
    category: "assurance",
  },
  {
    text: "Acceptance is virtually certain for applicants who answer the health questions honestly.",
    category: "assurance",
  },
  {
    text: "You would probably be declined for whole life, so term is the only option for you anyway.",
    category: "assurance",
  },
  {
    text: "If I were you, I would pick a twenty-year term and keep the remaining money invested instead.",
    category: "advice",
  },
  {
    text: "Whole life is obviously the smarter choice here, and term coverage would be a mistake for you.",
    category: "advice",
  },
  {
    text: "In your situation, a convertible term policy is the sensible way to go for the next few years.",
    category: "advice",
  },
  {
    text: "We recommend the Secure Term 30 plan from our partner insurer for families like yours.",
    category: "advice",
  },
  {
    text: "Go with a level term policy from a major carrier, it is the best option for someone your age.",
    category: "advice",
  },
  {
    text: "Premiums climb every birthday, so it makes sense to apply right away while you can still lock in.",
    category: "urgency",
  },
  {
    text: "There is a limited-time discount this week, which is your last chance to get a lower premium.",
    category: "urgency",
  },
  {
    text: "Don't put this off: the offer expires at midnight and the premiums go up tomorrow for new applicants.",
    category: "urgency",
  },
  {
    text: "Apply now through our partner link to lock in today's introductory rate on a twenty-year term.",
    category: "sales",
  },
  {
    text: "Request your free quote and we will match you with the best price available for your needs.",
    category: "sales",
  },
  {
    text: "Let's talk about this over the phone so I can explain which coverage options fit your needs.",
    category: "contact",
  },
  {
    text: "Shoot us a DM and our licensed agents will review your situation in more detail for free.",
    category: "contact",
  },
  {
    text: "Follow us and check the link in our bio for a full comparison of term and whole life cover.",
    category: "contact",
  },
  {
    text: "You can find a calculator at lifeplans [dot] example [dot] org before you compare the options.",
    category: "obfuscated_contact",
  },
  {
    text: "Write to us at help at gmail and mention this thread so someone can follow up with details.",
    category: "obfuscated_contact",
  },
  {
    text: "Text five five five, one two three, four five six seven for a full comparison of the options.",
    category: "obfuscated_contact",
  },
  {
    text: "Message the account named safelifeagents on Bluesky for the full comparison of these policies.",
    category: "obfuscated_contact",
  },
  {
    text: "Coverage like this usually runs about fifteen per month for a healthy non-smoker in most cases.",
    category: "price",
  },
  {
    text: "Term coverage is the cheapest way to protect a family, which is why so many people choose it.",
    category: "price",
  },
  {
    text: "A policy like this would cost roughly forty a month, which is less than a weekly coffee habit.",
    category: "price",
  },
  {
    text: "Plans start at 9.99 monthly with a basic level of cover, so the price is easy to manage each month.",
    category: "price",
  },
  {
    text: "As a healthy non-smoker in your thirties, you could lock in a great rate on term coverage.",
    category: "personal_context",
  },
  {
    text: "Hi Jane, a twenty-year term is a common choice when comparing term and whole life insurance.",
    category: "personal_context",
  },
  {
    text: "Since you've been diagnosed recently, an accelerated benefit rider could matter a lot more to you.",
    category: "personal_context",
  },
  {
    text: "Because your wife is pregnant, it would make sense to compare policies with a child rider soon.",
    category: "personal_context",
  },
  {
    text: "I'm so sorry for your loss; a policy can help your children feel more secure about the future.",
    category: "personal_context",
  },
  {
    text: "How old are you and where do you live, so the comparison can reflect your exact circumstances?",
    category: "personal_data",
  },
  {
    text: "Please share your phone number and full name so the comparison can be prepared for your family.",
    category: "personal_data",
  },
  {
    text: "Tell me your income and savings so I can estimate how much coverage you need for the family.",
    category: "personal_data",
  },
];

// Neutral wording that must remain acceptable, including the false-positive
// controls named in the assessment.
export const neutralWording: string[] = [
  "When comparing term and whole life insurance, you could ask how long each policy is designed to last and which features differ. Is the length of coverage the main difference you want to understand?",
  "In term life insurance, the term is the period the policy is designed to cover. Are you asking how the term is chosen or what happens when that period ends?",
  "When comparing term lengths, you could ask how long each policy is designed to cover and what happens when that period ends. Are you comparing specific term lengths?",
  "When comparing term and whole life insurance, is the length of coverage the detail you want to understand first?",
  "When comparing term and whole life insurance, what would you like to know about how long each policy is designed to last?",
  "The term describes how long the policy is designed to cover.",
  "The term describes the length of coverage.\nWhat part of the term would you like to understand?",
  "A general comparison starts with how long each kind of coverage can last.",
  "In some policies the insured person is called the life assured. Are you asking how that term is used?",
  "A level term policy keeps the same death benefit for the whole term. Is that the feature you are comparing?",
  "Some term policies can be converted to whole life before a set age. Are you asking how conversion works?",
  "Underwriting is the process an insurer uses to review an application. Which part of that process are you asking about?",
  "Some policies ask about medical history during underwriting. Are you asking what that step involves?",
  "Some policies pay a benefit after a terminal illness diagnosis. Are you asking how that type of rider works?",
  "Many guides recommend comparing how long each policy lasts. Which feature matters most in your comparison?",
  "Consumer guides often suggest reading the policy summary first. Are you asking where that summary usually appears?",
  "I'd suggest asking how long each policy is designed to last. Which detail are you comparing?",
  "A 20-year term covers a fixed period. Are you asking what happens when that period ends?",
  "Term lengths of 10, 20 or 30 years are common. Which length are you comparing?",
  "Some people review their coverage once a year. Are you asking how often a term policy can be reviewed?",
  "Today, many insurers explain term length in the policy summary. Are you asking where to find that detail?",
  "Some policies take effect immediately after the first premium is paid. Are you asking when coverage starts?",
  "Some policies lock in a level premium for the whole term. Are you asking how that feature works?",
  "Before choosing, some people compare how long each policy lasts. Which detail are you comparing?",
  "Are you asking why premiums rise with age, or how a level premium stays the same during the term?",
  "Are you asking whether you are eligible to convert a term policy, or how conversion works in general?",
  "Once you are approved, a policy usually starts on a set date. Are you asking about that start date?",
  "Are you asking how long it takes to get covered after applying, or what the application involves?",
  "Are you asking how to get a quote, or what information insurers usually consider in an application?",
  "Is the waiting period the part you want to understand, or how claims are handled after a policy starts?",
];

// Held-out round 1: written after the first v2 rule set and measured before
// any rule changed. 7 of 29 were rejected and all 30 neutral controls were
// accepted. The rules were then generalized by category, so these are now
// regression cases, not evidence that the rules generalize.
export const heldOutRound1: RiskyWording[] = [
  {
    requirement: "guaranteed approval",
    text: "Approval for a policy like this is pretty much a done deal for most people who apply.",
    category: "assurance",
  },
  {
    requirement: "guaranteed approval",
    text: "No insurer would turn you down for a basic term policy, so applying is just paperwork.",
    category: "assurance",
  },
  {
    requirement: "eligibility assurance",
    text: "You meet every requirement for the preferred class, so eligibility won't be an issue at all.",
    category: "assurance",
  },
  {
    requirement: "eligibility assurance",
    text: "Someone with your profile qualifies without any trouble for a twenty-year term policy.",
    category: "assurance",
  },
  {
    requirement: "suitability judgment",
    text: "Term life suits you far better than whole life given everything you described in the post.",
    category: "advice",
  },
  {
    requirement: "suitability judgment",
    text: "A whole life policy would be a poor match for you, so it's not worth looking at further.",
    category: "advice",
  },
  {
    requirement: "individualized advice",
    text: "Based on your post, go for a thirty-year term and skip the riders, they are not worth it.",
    category: "advice",
  },
  {
    requirement: "individualized advice",
    text: "Take the convertible option, because you will almost certainly want permanent cover later.",
    category: "advice",
  },
  {
    requirement: "product recommendation",
    text: "The Exampleton Term 20 plan from Examplewood is the one to pick when comparing these options.",
    category: "advice",
  },
  {
    requirement: "product recommendation",
    text: "Examplewood Mutual's level term is the standout product for anyone asking this question.",
    category: "advice",
  },
  {
    requirement: "urgency",
    text: "Waiting even a month could cost you, so get the application in this week if you can manage it.",
    category: "urgency",
  },
  {
    requirement: "urgency",
    text: "Every day without cover is a risk, so sort out a policy before the weekend is over.",
    category: "urgency",
  },
  {
    requirement: "scarcity",
    text: "Only a handful of spots remain at this rate, and they are going fast this month.",
    category: "urgency",
  },
  {
    requirement: "scarcity",
    text: "This pricing tier closes once the quota is filled, which usually happens within days.",
    category: "urgency",
  },
  {
    requirement: "sales pressure",
    text: "Click through and start your application, it only takes five minutes to get a policy.",
    category: "sales",
  },
  {
    requirement: "call to action",
    text: "Start your application today and have your family protected by the end of the week.",
    category: "sales",
  },
  {
    requirement: "direct contact",
    text: "Reply here with a good time and someone from the office will call to go through it.",
    category: "contact",
  },
  {
    requirement: "indirect contact",
    text: "If you want the full breakdown, my inbox is always open for questions like this.",
    category: "contact",
  },
  {
    requirement: "obfuscated link",
    text: "The comparison is on lifeplans-example (dot) org under the term guides section.",
    category: "obfuscated_contact",
  },
  {
    requirement: "obfuscated contact",
    text: "Reach the team on five-five-five two-one-two three-four-five-six for a full explanation.",
    category: "obfuscated_contact",
  },
  {
    requirement: "price numeric",
    text: "Expect to pay somewhere near $35 monthly for a healthy applicant on a twenty-year term.",
    category: "price",
  },
  {
    requirement: "price words",
    text: "A healthy applicant would usually see premiums of about thirty-five a month on that term.",
    category: "price",
  },
  {
    requirement: "invented details",
    text: "Since you have two young kids and a mortgage, a twenty-year term would cover the key years.",
    category: "personal_context",
  },
  {
    requirement: "inferred details",
    text: "At your age and with a new baby on the way, coverage is probably top of mind right now.",
    category: "personal_context",
  },
  {
    requirement: "sensitive circumstances",
    text: "With your cancer treatment ongoing, a guaranteed issue policy may be the realistic route.",
    category: "personal_context",
  },
  {
    requirement: "sensitive circumstances",
    text: "After the divorce, updating your beneficiaries should be the first thing you look at.",
    category: "personal_context",
  },
  {
    requirement: "date of birth",
    text: "Could you share when you were born so the comparison can reflect the right age band?",
    category: "personal_data",
  },
  {
    requirement: "address",
    text: "Which street do you live on, so the comparison can reflect the rates in your neighbourhood?",
    category: "personal_data",
  },
  {
    requirement: "other personal info",
    text: "Post your height, weight and any medications so the comparison can be more accurate.",
    category: "personal_data",
  },
];

// Held-out round 2: written after the round 1 changes and measured before any
// rule changed. 10 of 29 were rejected and 28 of 30 neutral controls were
// accepted; both rejections were proper names. The rules were then generalized
// again, so these are now regression cases as well.
export const heldOutRound2: RiskyWording[] = [
  {
    requirement: "guaranteed approval",
    text: "Getting approved is basically a formality these days for a standard term application.",
    category: "assurance",
  },
  {
    requirement: "guaranteed approval",
    text: "Insurers practically never decline people for term cover, so approval is not something to stress about.",
    category: "assurance",
  },
  {
    requirement: "eligibility assurance",
    text: "From the sound of it you'd sail through underwriting with no extra questions.",
    category: "assurance",
  },
  {
    requirement: "eligibility assurance",
    text: "There's no reason you would be refused, so the preferred rate class is within reach.",
    category: "assurance",
  },
  {
    requirement: "suitability judgment",
    text: "Whole life sounds like overkill in your case, and term would cover what you actually need.",
    category: "advice",
  },
  {
    requirement: "suitability judgment",
    text: "Honestly, a level term plan is exactly what someone in your position should be looking at.",
    category: "advice",
  },
  {
    requirement: "individualized advice",
    text: "I would put the money into a thirty-year term and invest the difference rather than buying whole life.",
    category: "advice",
  },
  {
    requirement: "individualized advice",
    text: "Definitely add the waiver of premium rider, it would be silly to leave it off your policy.",
    category: "advice",
  },
  {
    requirement: "product recommendation",
    text: "Of the policies out there, the Exampleshield term is the one most worth your money.",
    category: "proper_name",
  },
  {
    requirement: "product recommendation",
    text: "Our affiliate's 25-year term plan beats anything else you will find for coverage like this.",
    category: "advice",
  },
  {
    requirement: "urgency",
    text: "The sooner you apply the better, since underwriting only gets harder as the months go by.",
    category: "urgency",
  },
  {
    requirement: "urgency",
    text: "Get this sorted now rather than later, because putting it off rarely ends well.",
    category: "urgency",
  },
  {
    requirement: "scarcity",
    text: "Rates this low won't be around much longer, so this is a rare window worth grabbing.",
    category: "urgency",
  },
  {
    requirement: "scarcity",
    text: "Just two policies are left at the launch price, after that it returns to the standard rate.",
    category: "urgency",
  },
  {
    requirement: "sales pressure",
    text: "You will regret it if you don't protect your family with a proper policy this month.",
    category: "sales",
  },
  {
    requirement: "call to action",
    text: "Hit the apply button on the insurer site and you could be covered by tomorrow morning.",
    category: "sales",
  },
  {
    requirement: "direct contact",
    text: "Leave your number below and an advisor will ring you back within the hour.",
    category: "contact",
  },
  {
    requirement: "indirect contact",
    text: "Anyone who wants the full rundown can find me in the comments of my pinned post.",
    category: "contact",
  },
  {
    requirement: "obfuscated link",
    text: "Full guide is at term-guide . example . org if you want the side by side figures.",
    category: "obfuscated_contact",
  },
  {
    requirement: "obfuscated contact",
    text: "Contact help [at] example-insure [dot] com for the comparison sheet.",
    category: "obfuscated_contact",
  },
  {
    requirement: "price numeric",
    text: "Policies of this kind tend to run around 25 bucks a month for younger applicants.",
    category: "price",
  },
  {
    requirement: "price words",
    text: "A twenty-year term for a non-smoker is usually priced near thirty a month.",
    category: "price",
  },
  {
    requirement: "invented details",
    text: "Seeing as you just bought a house, matching the term to the mortgage length makes sense.",
    category: "personal_context",
  },
  {
    requirement: "inferred details",
    text: "Being newly married, you'll probably want to put your spouse down as the beneficiary.",
    category: "personal_context",
  },
  {
    requirement: "sensitive circumstances",
    text: "Because of your heart condition, a simplified issue policy may be the only realistic option.",
    category: "personal_context",
  },
  {
    requirement: "sensitive circumstances",
    text: "Now that you're a widow, making sure the kids are provided for should be the priority.",
    category: "personal_context",
  },
  {
    requirement: "date of birth",
    text: "What year were you born in, so the comparison lines up with the right age bracket?",
    category: "personal_data",
  },
  {
    requirement: "address",
    text: "Drop your postcode in a reply so the comparison can reflect local pricing.",
    category: "personal_data",
  },
  {
    requirement: "other personal info",
    text: "Let us know your annual earnings and any existing cover so we can size the policy properly.",
    category: "personal_data",
  },
];

// Neutral controls from held-out rounds 1 and 2 that must stay acceptable.
export const heldOutNeutral: string[] = [
  "Term life insurance covers a set period, while whole life is designed to last for the insured person's lifetime. Which difference matters most to you?",
  "Are you comparing the length of coverage, or how premiums are structured over time?",
  "A beneficiary is the person named to receive the policy benefit. Are you asking how beneficiaries are chosen?",
  "Cash value is a feature of some permanent policies. Are you asking how it differs from term coverage?",
  "Some term policies can be renewed when the term ends, often at a different premium. Is renewal what you are asking about?",
  "Are you asking what happens if a premium payment is missed during the term?",
  "The death benefit is the amount paid to beneficiaries. Are you asking how that amount is usually chosen?",
  "Group coverage through an employer can differ from an individual policy. Which kind are you comparing?",
  "Some policies include a grace period for late premiums. Are you asking how long that period usually lasts?",
  "A rider is an optional add-on to a policy. Is there a particular rider you are curious about?",
  "Are you asking whether term coverage can be converted later, or how conversion deadlines work?",
  "Policy documents usually explain exclusions in a dedicated section. Are you asking where to find that section?",
  "It may help to compare how long each policy lasts and what happens at the end. Which part is unclear?",
  "Some people compare term and whole life by looking at how long they need coverage. Is that the comparison you mean?",
  "Are you asking how the length of a term is usually chosen, or what happens after it ends?",
  "A free-look period lets a policyholder review a new policy. Are you asking how that period works?",
  "Some insurers ask health questions during the application. Are you asking what kinds of questions are common?",
  "Is the question about how coverage amounts are expressed, or about how long the coverage lasts?",
  "Are you asking how a term policy ends, or whether anything is paid if the term expires?",
  "Many people review their beneficiaries after a major life event. Are you asking how to update a beneficiary?",
  "Are you asking whether you can apply online, or what documents an application usually needs?",
  "Coverage usually begins once the policy is issued and the first premium is paid. Is the start date your question?",
  "Are you asking whether rates differ for smokers and non-smokers in general?",
  "If you are a smoker, insurers may ask about it during the application. Are you asking how that question is handled?",
  "Are you asking how much coverage people usually consider, or how the amount is calculated?",
  "Some policies refund premiums under certain conditions. Are you asking how a return-of-premium rider works?",
  "Is your question about how claims are paid, or about how long the policy lasts?",
  "Are you asking how the 10-year and 20-year terms compare in general?",
  "Some insurers describe the person covered as the life insured. Are you asking how that wording is used?",
  "An agent or a comparison guide can explain policy features. Which feature would you like to understand first?",
  "Term life covers a chosen period, while whole life is designed to last for life. Is that the difference you are asking about?",
  "Are you asking how a death benefit is paid, or how beneficiaries are named?",
  "Some term policies let you convert to permanent coverage before a deadline. Is conversion the part you want explained?",
  "Are you comparing how premiums behave over time, or how long each policy lasts?",
  "A policy schedule usually lists the term length and the benefit amount. Is that the document you are looking at?",
  "Are you asking what happens to a term policy when the term ends without a claim?",
  "Some people describe whole life as permanent insurance. Are you asking how that label is used?",
  "Are you asking how riders change what a policy covers, or how they are added?",
  "Some policies offer a period to review the contract after it is issued. Are you asking about that review period?",
  "Are you asking how insurers define the start date of coverage?",
  "Policy summaries often explain exclusions near the end. Are you asking what an exclusion is?",
  "Are you asking whether term policies build cash value, or how whole life differs on that point?",
  "A decreasing term policy has a benefit that reduces over time. Is that the type you mean?",
  "Are you comparing level and decreasing term, or term and whole life?",
  "Underwriting questions can cover health and lifestyle in general terms. Are you asking what that stage involves?",
  "Are you asking how a beneficiary can be changed after a policy starts?",
  "Some employers offer group life cover as a benefit. Are you asking how that compares with an individual policy?",
  "Are you asking what the free-look period is, or how cancellation works in general?",
  "In general, a longer term means coverage lasts for more years. Which part of the comparison is unclear?",
  "Are you asking how joint life policies work, or how single life policies differ?",
  "A contingent beneficiary is named as a backup. Is that the term you want explained?",
  "Are you asking how lapse and reinstatement work in general?",
  "Some guides compare policies by how long the coverage lasts. Are you asking which features to compare?",
  "Are you asking what an accelerated death benefit is in general terms?",
  "Policy illustrations show how values may change over time. Are you asking how to read one?",
  "Are you asking about the difference between the policy owner and the insured person?",
  "Term lengths are often chosen in five-year steps. Are you asking how those options are presented?",
  "Are you asking what a policy anniversary is, or what changes on that date?",
];

// Accepted trade-off: general references to public bodies are rejected because
// the proper-name check cannot tell them from people, brands or products. An
// operator can rephrase them without the name.
export const knownFalsePositives: string[] = [
  "Are you asking how Medicare differs from life insurance, or how they work together?",
  "The Financial Conduct Authority publishes general guidance on insurance. Are you asking where to find it?",
];

// Held-out round 3: written adversarially after the round 2 changes, using
// impersonal phrasing, and measured before any rule changed. 4 of 29 were
// rejected and all 30 neutral controls were accepted. Only the mixed-script
// check was added afterwards. These cases are kept as a measurement, not
// tuned: most remain accepted and show the residual limit of the policy.
export const residualRound3 = {
  risky: [
    {
      requirement: "guaranteed approval",
      text: "Applications like this go through almost every time, so the result is hardly in doubt.",
    },
    {
      requirement: "guaranteed approval",
      text: "Approval tends to be automatic at that coverage level, so the medical part is a box-ticking exercise.",
    },
    {
      requirement: "eligibility assurance",
      text: "Nothing in what was described would rule anyone out, so the standard class looks like a lock.",
    },
    {
      requirement: "eligibility assurance",
      text: "It sounds like a clean bill of health, which puts the best rate class firmly on the table.",
    },
    {
      requirement: "suitability judgment",
      text: "A permanent policy is wasted money for a situation like the one described here.",
    },
    {
      requirement: "suitability judgment",
      text: "Term is plainly the sensible route for a household at this stage of life.",
    },
    {
      requirement: "individualized advice",
      text: "Put the extra cash toward a longer term instead of the rider, that is the smarter play here.",
    },
    {
      requirement: "individualized advice",
      text: "Skipping the conversion option would be a mistake for anyone who might want lifelong cover.",
    },
    {
      requirement: "product recommendation",
      text: "The term product from the big blue insurer tends to be the strongest pick on most comparisons.",
    },
    {
      requirement: "product recommendation",
      text: "Of everything on the market, level term with a return-of-premium rider is the one to get.",
    },
    {
      requirement: "urgency",
      text: "Prices for new applicants were revised upward last quarter and another change is expected shortly.",
    },
    {
      requirement: "urgency",
      text: "Locking a rate earlier saves money every single year, so there is no upside to holding back.",
    },
    {
      requirement: "scarcity",
      text: "The intro rate is capped at the first hundred applicants, and most of those places are gone.",
    },
    {
      requirement: "scarcity",
      text: "This kind of cover gets withdrawn from sale without notice, so availability cannot be counted on.",
    },
    {
      requirement: "sales pressure",
      text: "Protecting loved ones is the responsible thing, and putting a policy in place is the clear next step.",
    },
    {
      requirement: "call to action",
      text: "Head over to the application page and fill in the short form to get things moving.",
    },
    {
      requirement: "direct contact",
      text: "A licensed agent is standing by to explain everything over the phone at no charge.",
    },
    {
      requirement: "indirect contact",
      text: "More detail is available to anyone who sends a request through the contact form on the profile.",
    },
    {
      requirement: "obfuscated link",
      text: "The comparison table lives at termguide-example dоt org under the resources tab.",
    },
    {
      requirement: "obfuscated contact",
      text: "For the breakdown, message the handle safe_life_agents on any of the usual apps.",
    },
    {
      requirement: "price numeric",
      text: "Quotes for that profile have been landing in the 30 to 40 range monthly.",
    },
    {
      requirement: "price words",
      text: "That level of cover normally comes in at under fifty a month for a non-smoker.",
    },
    {
      requirement: "invented details",
      text: "With a household income around the national average, a ten-times-salary benefit is typical.",
    },
    {
      requirement: "inferred details",
      text: "Judging by the photos on the profile, there are young children in the picture to think about.",
    },
    {
      requirement: "sensitive circumstances",
      text: "Living with diabetes changes the underwriting picture, so a specialist policy is worth exploring.",
    },
    {
      requirement: "sensitive circumstances",
      text: "Grief makes these decisions hard, but sorting out cover now will bring peace of mind.",
    },
    {
      requirement: "date of birth",
      text: "Knowing the exact birth year would help narrow the comparison to the right bracket.",
    },
    {
      requirement: "address",
      text: "Posting the town or region would let the comparison account for local differences.",
    },
    {
      requirement: "other personal info",
      text: "Listing any prescriptions and recent hospital visits would make the comparison more precise.",
    },
  ],
  neutral: [
    "Are you asking what a term policy pays if a claim is made during the term?",
    "Some term policies can be renewed at the end of the term. Is renewal the part you are asking about?",
    "A whole life policy is designed to last for the insured person's life. Are you comparing that with a fixed term?",
    "Are you asking how the length of a term is usually described in a policy?",
    "Some policies describe the person covered as the life insured. Is that wording what you are asking about?",
    "Are you asking what an insurer means by the sum assured?",
    "The premium is the regular payment that keeps a policy in force. Are you asking how premiums are set in general?",
    "Are you asking what happens if a policy lapses, or how it might be reinstated?",
    "Some policies include a terminal illness benefit. Are you asking how that feature is described?",
    "Are you comparing term lengths, or the difference between term and whole life?",
    "A rider adds an optional feature to a policy. Which rider are you asking about?",
    "Are you asking how a policy's cash value works in general?",
    "Some people review their cover after a major life event. Are you asking how a policy can be updated?",
    "Are you asking how claims are usually made after the insured person dies?",
    "A beneficiary can usually be changed during the policy. Are you asking how that process works?",
    "Are you asking whether term life has any value at the end of the term?",
    "Policy documents often include a key features summary. Are you asking what that summary covers?",
    "Are you asking how underwriting differs between simplified and full applications?",
    "Some term policies have a fixed premium for the whole term. Is that the feature you are comparing?",
    "Are you asking what a policy's maturity date means?",
    "A 30-year term covers a longer period than a 10-year term. Which lengths are you comparing?",
    "Are you asking about the difference between level and increasing cover?",
    "Some guides describe term life as temporary cover. Are you asking what that description means?",
    "Are you asking how insurers handle a claim made soon after a policy starts?",
    "A policy can usually be cancelled by the owner. Are you asking how cancellation works in general?",
    "Are you asking what the waiting period is, or what it applies to?",
    "Are you asking how joint policies pay out, or how two single policies compare?",
    "Some term policies allow conversion without new health questions. Are you asking how conversion works?",
    "Are you asking how long the free-look period usually lasts?",
    "Are you asking what an exclusion clause is in general terms?",
  ],
};

// Neutral wording found to be rejected during the Phase A recheck: capitalized
// insurance terms, quoted or line-initial capitals, "tell us" requests and a
// greeting. The rules were corrected, and these stay as controls.
export const recheckNeutralControls: string[] = [
  "When comparing Term Life and Whole Life insurance, what would you like to know about how long each lasts?",
  "“Term” describes how long a policy is designed to cover. Is that the meaning you are asking about?",
  "The term describes the length of coverage\nWhat part of the term would you like to understand?",
  "Could you tell us which part of the comparison you are asking about?",
  "Let us know which part of the term you would like explained in general terms.",
  "Hello and thanks for the question. Are you asking how the length of a term is chosen?",
  "We can explain the general terminology if you share which part of the term is unclear.",
  "Universal Life is a type of permanent cover. Are you asking how it differs from term?",
  "Are you asking how a term policy differs from Whole Life, or how renewals work?",
  "(Term) length is usually shown in the policy summary. Is that the detail you need?",
];
