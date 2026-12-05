import { evolutionArticle } from './evolution-case-study';

// Recovered Software Factory learning drafts, edited against their evidence windows.
export const learningPath = (slug: string) => `/projects/software-factory/learning/${slug}`;

export const learningArticles = [
  evolutionArticle,
  {
    "title": "Visual regression is not a design review",
    "slug": "visual-regression-is-not-a-design-review",
    "description": "I changed what the factory uses as a design reference after regression checks preserved the wrong baseline.",
    "paragraphs": [
      "When I started building the Software Factory showcase, one of the things I wanted to preserve was the visual identity of my website. The factory had already validated the page across different viewport sizes and themes. Its regression checks passed. Yet the result did not feel consistent with the work I had recently completed on my Blog, Speaking and Mentoring pages.",
      "The issue was not that the regression test was wrong. It was answering a different question. It could tell me whether the implementation had changed, but not whether the existing implementation was the right reference in the first place.",
      "I wanted the factory to distinguish between preserving an approved design and reproducing an older one. I also wanted to retain the background pattern that gives my website its own identity, without letting it compete with the content.",
      "The correction was therefore both visual and procedural. The showcase adopted the more recent editorial conventions, while the factory's review process gained an explicit requirement to establish the appropriate design authority before evaluating a change. Visual regression remains important, but it is now complemented by a review of design conformance.",
      "In the corrected showcase I kept the background pattern in one strip outside the reading column. I used the Blog for reading hierarchy and compared the showcase with Speaking and Mentoring before reviewing the result across themes and viewports.",
      "The lesson I take from this is that a test can pass and still leave the underlying question unanswered. Improving the factory means improving the questions it asks, not simply adding more tests."
    ]
  },
  {
    "title": "The hidden cost of a long AI conversation",
    "slug": "the-hidden-cost-of-a-long-ai-conversation",
    "description": "A short response can still require substantial context. I look at what two prompt windows reveal about repeated input.",
    "paragraphs": [
      "One of the assumptions I wanted to challenge when building the Software Factory was that a shorter answer meant a cheaper task.",
      "As I began measuring the executions, I found that the amount of context processed by the model was often considerably larger than the amount of content it generated. A review could produce a fairly short result while repeatedly processing a substantial amount of input.",
      "In the reissued showcase prompt, the primary stream processed 8,627,126 input tokens over 56 responses and produced 21,418 output tokens. The later showcase follow-up processed 7,088,118 input tokens over 35 responses. Its first response took 175,147 input tokens and its peak reached 218,680. These totals include cached input. The follow-up reached a higher peak even though it processed less input overall.",
      "This changed the question I was asking. Instead of focusing only on which model to use, I started looking at the information each agent needed to perform its responsibility. Does a reviewer need the full implementation history, or would the acceptance criteria, the affected changes and the supporting evidence be enough?",
      "The factory now has guidance for progressive skill loading, compact reviewer handoffs and advisory context budgets. The aim is to reduce repeated work without reducing the quality of the review.",
      "The early measurements are useful for identifying where to investigate, but they do not yet establish a saving. Different tasks involve different requirements, and cached input does not necessarily have the same financial cost as uncached input. The next step is to compare equivalent work under the same acceptance criteria.",
      "For me, the interesting part is not simply making a conversation smaller. It is learning how to give each agent enough context to make a good decision, without repeatedly asking it to process information that does not contribute to that decision."
    ]
  },
  {
    "title": "Measuring the factory without making it more expensive",
    "slug": "measuring-the-factory-without-making-it-more-expensive",
    "description": "I am moving routine measurement into deterministic tooling and keeping shared model usage distinct from exclusive charges.",
    "paragraphs": [
      "If the purpose of the Software Factory is to make engineering more efficient, the way I measure that efficiency should not become another expensive engineering activity.",
      "The initial measurement workflow gave me access to useful token counters and a historical dashboard. It also exposed a limitation: having a way to register an execution is not the same as having an execution that is automatically measured.",
      "The direction I am taking is to move routine collection outside the model's reasoning loop. A deterministic collector should use the execution evidence available from the runtime, preserve the relationship between a prompt and its delegated work, and retain the original measurement boundaries.",
      "The current implementation has an importer and a private collector with deterministic tests. The offline report can show a primary stream and a reviewer stream separately. For the showcase follow-up, I could inspect each counter, but I could not establish whether they could be added. That distinction matters more than getting one number on the page.",
      "There is an important distinction here. A model request can be associated with several skills or tools, but that does not mean the whole request should be counted against each of them. The accounting needs to preserve the shared relationship without counting the same consumption multiple times.",
      "The same principle applies when the runtime does not expose a measurement. An unknown value is not a zero, and a functioning importer is not proof that every execution is automatically captured.",
      "The tests establish the collector’s behaviour with controlled inputs. Ordinary-prompt capture across runtime configurations, complete delegated accounting and coverage for historical prices still need verification.",
      "My goal is to build a measurement capability that becomes cheaper to operate as it matures, while giving me enough evidence to make better engineering decisions. Whether the factory achieves that goal is something the subsequent executions will need to demonstrate."
    ]
  }
];
