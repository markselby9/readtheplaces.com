/**
 * The commons this atlas is built on, and the handful of books that carry a
 * charity link of their own.
 *
 * Read the Places earns nothing and collects nothing. What it can do is send
 * readers back to the open, donation-funded work it stands on — every map,
 * the popularity data, the public-domain texts — and, on a few books where
 * the connection is plain, to a charity the novel itself points at.
 *
 * Every URL here is the organisation's own official donate page, verified
 * live on 2026-12-28. No affiliate or tracking links, ever: if a link cannot
 * be verified, it does not go in. This is a hand-kept list, not a system —
 * adding a book means checking the charity is established, registered, and
 * uncontroversially apt for that novel.
 */

export interface CommonsOrg {
  name: string;
  /** What it gives this site, in one or two plain sentences. */
  gives: string;
  donateUrl: string;
  /** Link text, meaningful out of context. */
  donateLabel: string;
}

export const COMMONS: CommonsOrg[] = [
  {
    name: 'OpenStreetMap',
    gives:
      'Every map on this site is drawn from OpenStreetMap, the free map of the world built by volunteers. The streets Clarissa Dalloway crosses and the coastline Meursault walks are there because strangers surveyed, traced and corrected them, and gave the result away.',
    donateUrl: 'https://supporting.openstreetmap.org/donate/',
    donateLabel: 'Donate to the OpenStreetMap Foundation',
  },
  {
    name: 'Wikipedia and the Wikimedia Foundation',
    gives:
      'Wikipedia is where the atlas checks what a place is and was, and its readership is the stand-in this site uses for a book’s fame when it orders the catalogue. It is written by volunteers and kept free of advertising by reader donations.',
    donateUrl: 'https://donate.wikimedia.org/',
    donateLabel: 'Donate to the Wikimedia Foundation',
  },
  {
    name: 'Project Gutenberg',
    gives:
      'For public-domain novels, every waypoint is pinned to the verbatim line that names the place, checked against the full text at build time. Those texts come from Project Gutenberg, which has been digitising books and giving them away since 1971.',
    donateUrl: 'https://www.gutenberg.org/donate/',
    donateLabel: 'Donate to Project Gutenberg',
  },
  {
    name: 'The Internet Archive',
    gives:
      'The Internet Archive keeps the copies behind the copies: old editions, out-of-print translations and the historical maps some books here are drawn on. It is a non-profit library, and it runs on donations.',
    donateUrl: 'https://archive.org/donate',
    donateLabel: 'Donate to the Internet Archive',
  },
  {
    name: 'Book Aid International',
    gives:
      'One more, because this is a site about reading. Book Aid International sends brand-new books, donated by publishers, to libraries, schools and refugee camps where books are scarce. It is a registered charity in England and Wales (no. 313869), and a few pounds sends a book.',
    donateUrl: 'https://bookaid.org/donate/',
    donateLabel: 'Donate to Book Aid International',
  },
];

export interface BookCharity {
  charity: string;
  /** Why this charity, for this book, in one sentence. */
  why: string;
  donateUrl: string;
}

/**
 * Hand-picked, deliberately few. Keyed by book slug; a book not listed here
 * shows nothing. Verified live on 2026-12-28.
 */
export const BOOK_CHARITIES: Record<string, BookCharity> = {
  'watership-down': {
    charity: 'the Rabbit Welfare Association & Fund',
    why: 'Hazel’s warren is fiction; the rabbits it stands for are not. The Rabbit Welfare Association & Fund (registered charity no. 1167093) works for the welfare of domestic rabbits in Britain.',
    donateUrl: 'https://shop.rabbitwelfare.co.uk/product-category/donate/',
  },
  'a-christmas-carol': {
    charity: 'Crisis',
    why: 'Dickens wrote this book against the cold. Crisis is the national charity for people facing homelessness in Great Britain, at Christmas and the rest of the year.',
    donateUrl: 'https://www.crisis.org.uk/get-involved/donate',
  },
  'moby-dick': {
    charity: 'Whale and Dolphin Conservation',
    why: 'The white whale survived Ahab. Whale and Dolphin Conservation (registered charity no. 1014705) works to keep real whales and dolphins safe and free.',
    donateUrl: 'https://uk.whales.org/give_donate/',
  },
  'oliver-twist': {
    charity: 'Barnardo’s',
    why: 'Oliver asked for more in a workhouse Dickens wanted abolished. Barnardo’s (registered charity no. 216250) has worked with vulnerable children in the UK for over 150 years.',
    donateUrl: 'https://www.barnardos.org.uk/get-involved/donate',
  },
  'the-grapes-of-wrath': {
    charity: 'Feeding America',
    why: 'The Joads crossed a country looking for work and food. Feeding America is the largest hunger-relief charity in the United States, supplying food banks nationwide.',
    donateUrl: 'https://www.feedingamerica.org/ways-to-give',
  },
  'the-hobbit': {
    charity: 'the Woodland Trust',
    why: 'The Shire’s green lanes and old trees are the England Tolkien loved. The Woodland Trust is the UK’s largest woodland conservation charity, protecting and planting native woods.',
    donateUrl: 'https://www.woodlandtrust.org.uk/support-us/give/donations',
  },
  'pride-and-prejudice': {
    charity: 'Jane Austen’s House',
    why: 'Austen revised and published her novels in a small house in Chawton, Hampshire. Jane Austen’s House (registered charity no. 1156458) is the independent museum that keeps it standing.',
    donateUrl: 'https://janeaustens.house/support/',
  },
  'jane-eyre': {
    charity: 'the Brontë Parsonage Museum',
    why: 'Charlotte Brontë wrote Jane Eyre in the parsonage at Haworth. The Brontë Society (registered charity no. 529952) runs the museum there and cares for the world’s largest Brontë collection.',
    donateUrl: 'https://www.bronte.org.uk/donate',
  },
};

export function charityForBook(slug: string): BookCharity | undefined {
  return BOOK_CHARITIES[slug];
}
