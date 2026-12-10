import "server-only";
// Published wording is retained. Dates describe the source, not an invented spoken date.
export const quotes = [
  {
    text: "The only thing we have to fear is fear itself",
    author: "Franklin D. Roosevelt",
    date: "1933",
    hint: "A nation in crisis. A reminder that fear can be its own greatest obstacle.",
    source:
      "https://www.archives.gov/milestone-documents/president-franklin-roosevelts-first-inaugural-address",
  },
  {
    text: "All the world’s a stage",
    author: "William Shakespeare",
    date: "c. 1599",
    hint: "Life as a performance, with an entrance and an exit for everyone.",
    source:
      "https://www.folger.edu/explore/shakespeares-works/as-you-like-it/read/2/7/",
  },
  {
    text: "Ask not what your country can do for you",
    author: "John F. Kennedy",
    date: "1961",
    hint: "An inaugural call to put public service before personal benefit.",
    source:
      "https://www.jfklibrary.org/learn/about-jfk/historic-speeches/inaugural-address",
  },
  {
    text: "Government of the people by the people for the people",
    author: "Abraham Lincoln",
    date: "1863",
    hint: "A vision of democracy, spoken on a Civil War battlefield.",
    source:
      "https://www.nps.gov/linc/learn/historyculture/gettysburgaddress.htm",
  },
  {
    text: "I think therefore I am",
    author: "René Descartes",
    date: "1637 · English translation",
    hint: "Even radical doubt leaves one certainty: the mind doing the doubting.",
    source: "https://www.gutenberg.org/ebooks/59",
  },
  {
    text: "To be or not to be that is the question",
    author: "William Shakespeare",
    date: "c. 1600",
    hint: "A Danish prince wrestles with existence in a famous soliloquy.",
    source:
      "https://www.folger.edu/explore/shakespeares-works/hamlet/read/3/1/",
  },
  {
    text: "It is a truth universally acknowledged",
    author: "Jane Austen",
    date: "1813",
    hint: "The opening of a novel about first impressions, courtship, and social class.",
    source: "https://www.gutenberg.org/ebooks/1342",
  },
  {
    text: "The unexamined life is not worth living",
    author: "Socrates",
    date: "399 BCE · English translation",
    hint: "A philosopher defends a life of questioning at his trial.",
    source: "https://www.gutenberg.org/ebooks/1656",
  },
  {
    text: "Nothing will come of nothing",
    author: "William Shakespeare",
    date: "c. 1606",
    hint: "A king demands declarations of love from his daughters.",
    source:
      "https://www.folger.edu/explore/shakespeares-works/king-lear/read/1/1/",
  },
  {
    text: "I am large I contain multitudes",
    author: "Walt Whitman",
    date: "1855",
    hint: "A poet embraces the contradictions and many selves within one person.",
    source:
      "https://www.poetryfoundation.org/poems/45477/song-of-myself-1892-version",
  },
  {
    text: "Hope is the thing with feathers",
    author: "Emily Dickinson",
    date: "c. 1861",
    hint: "An enduring feeling takes the form of a small bird that keeps singing.",
    source:
      "https://www.poetryfoundation.org/poems/42889/hope-is-the-thing-with-feathers-314",
  },
  {
    text: "That which does not kill me makes me stronger",
    author: "Friedrich Nietzsche",
    date: "1889 · English translation",
    hint: "A German philosopher considers resilience in the face of adversity.",
    source: "https://www.gutenberg.org/ebooks/52263",
  },
];
export function dailyQuote(day: string) {
  const index = Math.floor(Date.parse(day + "T00:00:00Z") / 86400000);
  // Avoid adjacent speakers, including across the end of the collection.
  return quotes[((index % quotes.length) + quotes.length) % quotes.length];
}
