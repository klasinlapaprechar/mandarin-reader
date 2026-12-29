# Mandarin Reader

A Claude widget for the iPhone and iPad Home Screen that teaches vocabulary from a 48-lesson intermediate Mandarin course, one lesson a week.

<p align="center"><a href="docs/demo.mp4"><img src="docs/demo.gif" width="360" alt="Demo: reading a sentence, flashcards, new context, and 48 lessons filling up"></a></p>

<p align="center"><a href="docs/demo.mp4">Watch the demo with sound</a> · <a href="#get-the-widget">Get the widget</a></p>

| Days | What you do |
| --- | --- |
| 1–3 | Read short sentences with the new words in gold, then check those words |
| 4–5 | Flashcards: Chinese to English, then English to Chinese |
| 6–7 | Use the words in new situations: fill the gap, then say the whole sentence |

Words you mark **Again** come back later in the same day, and up to four weak words return on day 4 of later lessons.

The week above is the default. You can set your own pace, see [Settings](#settings).

## Which book it follows

The lesson order, topics and choice of words follow *A New China: An Intermediate Reader of Modern Chinese* (Princeton University Press). The page numbers in the widget point to that book.

**No text from the book is in this repository.** Every sentence, meaning and translation was newly written, and the sentences only retell each lesson in brief. For the full readings, get the book. This project is not connected with the authors or the publisher.

## Get the widget

**You need**

- An iPhone or iPad with iOS 26.4 or later
- The current Claude app. Making Home Screen widgets is in beta on the Pro, Max and Ultra plans.

**1. Download the two widget files**

- On the phone or a computer, open [`widget/widget.js`](widget/widget.js) and tap the download button above the code. Do the same for [`widget/widget.json`](widget/widget.json).
- Or take everything at once: **Code > Download ZIP**, then open the ZIP. On an iPhone it lands in the Files app, where a tap unzips it.
- Or with Git: `git clone https://github.com/klasinlapaprechar/mandarin-reader.git`

**2. Give them to Claude**

In the Claude app, start a new chat, attach both files, and send:

> Make these two files into my Home Screen widget. Keep the code unchanged.

**3. Put it on your Home Screen**

1. Touch and hold an empty spot on the Home Screen, then tap **Edit > Add Widget**.
2. Choose **Claude**, then **Widgets**, and pick a size. Large shows the most: day buttons, lesson arrows and full translations.
3. Touch and hold the new widget, tap **Edit Widget**, and choose **Mandarin Reader**.

It starts at lesson 1, day 1, and remembers where you stopped.

![Four sizes](docs/preview.png)

## Settings

Touch and hold the widget, then tap **Edit Widget**.

| Row | What it sets |
| --- | --- |
| **Date** | Your start date. Until then the widget counts down, with a **Start now** button. After it, you see whether you are on plan, ahead or behind. Leave it empty to go at your own pace. |
| **Option** (Start lesson) | The lesson your course begins at, 1 to 48. Each start lesson keeps its own place. |
| **Number** (Days per lesson) | 1 to 7. The same reading, flashcards and new contexts are shared out over that many days. |

iOS fixes the names of the rows, so they read Date, Option and Number.

## Change or add lessons

The lessons are plain text in `lessons/`:

```
# 1|到了北京|Arriving in Beijing|1-3
飞机晚上七点[准时][降落]。|The plane lands on time at seven in the evening.|zhun3shi2;jiang4luo4|on time;to land
面试那天，你一定要[准时]到。|Be sure to arrive on time on interview day.
```

- The `#` line has the number, title, English title and book pages.
- A line with 4 fields is a reading sentence: new words in brackets, then the English, the pinyin with tone numbers (5 is neutral), and the meanings. Each lesson has 9, three a day.
- A line with 2 fields is a new-context sentence that uses 1 word of the lesson. Each lesson has 6.

Then run `python3 build.py`. It needs only Python 3 and writes `widget/widget.js`, which can be at most 64 KB. The readable code is in `src/widget.js`.

Found a mistake in a tone or a sentence? Please open an issue.

## License

MIT, see `LICENSE`.
