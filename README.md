# Mandarin Reader

A Claude widget for the iPhone and iPad Home Screen that teaches vocabulary from a 48-lesson intermediate Mandarin course, one lesson a week.

<p align="center"><a href="docs/demo.mp4"><img src="docs/demo.gif" width="360" alt="Demo: reading a sentence, flashcards, new context, and 48 lessons filling up"></a></p>

<p align="center"><a href="docs/demo.mp4">Watch the demo with sound</a> · <a href="#get-the-widget">Get the widget</a></p>

The calendar picks the lesson and the work of the day. You only tap back and forth through the lines.

| Part of the lesson | What the widget shows |
| --- | --- |
| Days 1–3 | The reading, line by line: new words in gold, pinyin, meanings and a translation |
| Days 4–5 | Flashcards: Chinese to English, then English to Chinese |
| Days 6–7 | The words in new situations: fill the gap, then say the whole sentence |

A week a lesson is the default. You can choose another pace, see [Settings](#settings).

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
2. Choose **Claude**, then **Widgets**, and pick a size. Medium and Large show each line with its meanings, Large adds the full translation.
3. Touch and hold the new widget, tap **Edit Widget**, and choose **Mandarin Reader**.

It starts at lesson 1 on the day you add it, and moves on at midnight.

![Four sizes](docs/preview.png)

## Settings

Touch and hold the widget, then tap **Edit Widget**.

| Row | What it sets |
| --- | --- |
| **Date** | Your start date. Leave it empty to start on the day you add the widget. Before the date you can already look through the first lesson. |
| **Option** (Start lesson) | The lesson your schedule begins at, 1 to 48 |
| **Number** (Days per lesson) | 1 to 7. The same work is shared out over that many days. |

iOS fixes the names of the rows, so they read Date, Option and Number. There are no lesson buttons in the widget on purpose: to follow another schedule, change these rows, or remove the widget and add it again.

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
