# Mandarin Reader

A Claude widget for the iPhone and iPad Home Screen that teaches vocabulary from a 48-lesson intermediate Mandarin course, one lesson a week.

<p align="center"><a href="https://klasinlapaprechar.github.io/mandarin-reader/"><img src="docs/demo.png" width="640" alt="The demo page: the widget with a sentence of lesson 1, and controls for size, day, lesson and pace"></a></p>

<p align="center"><b><a href="https://klasinlapaprechar.github.io/mandarin-reader/">Try the interactive demo</a></b> · <a href="#get-the-widget">Get the widget</a></p>

The demo runs the widget's own code in your browser: tap through any of the 48 lessons, in every size. It is a single file, so you can also download [`docs/index.html`](docs/index.html) and open it offline.

The calendar picks the lesson and the work of the day, and you tap back and forth through the lines. To study another lesson, tap the lesson in the widget and choose it from the menu.

| Part of the lesson | What the widget shows |
| --- | --- |
| Days 1–3 | The reading, line by line: new words in gold, pinyin, meanings and a translation |
| Days 4–5 | Flashcards: Chinese to English, then English to Chinese |
| Days 6–7 | The words in new situations: fill the gap, then say the whole sentence |

**Jump through the lines.** In Medium and larger, tap anywhere on the bar to go to that part of the lesson. It has up to 9 parts, so in a long lesson each part holds a few lines. (iOS widgets can't be dragged, so the bar takes taps, not slides.)

**Cover the pinyin and English.** On reading lines, tap the eye button. The pinyin, the meanings and the translation flip out of sight and only the Chinese stays, line after line, until you tap the eye again. **Next line** keeps working as before. The Small size has no eye button: it shows the line first, and the meanings when you tap **Show**.

A week a lesson is the default. You can choose another pace, see [Settings](#settings).

## Which book it follows

The lesson order, topics and choice of words follow *A New China: An Intermediate Reader of Modern Chinese* (Princeton University Press). The page numbers in the widget point to that book.

**No text from the book is in this repository.** Every sentence, meaning and translation was newly written, and the sentences only retell each lesson in brief. For the full readings, get the book. If you own it, you can [build a widget from your own copy](#use-your-own-copy-of-the-book). This project is not connected with the authors or the publisher.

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

![The four sizes: Tall, Medium, Large and Small](docs/preview.png)

## Settings

Touch and hold the widget, then tap **Edit Widget**.

| Row | What it sets |
| --- | --- |
| **Date** | Your start date. Leave it empty to start on the day you add the widget. Before the date you can already look through the first lesson. |
| **Option** (Start lesson) | The lesson your schedule begins at, 1 to 48 |
| **Number** (Days per lesson) | 1 to 7. The same work is shared out over that many days. |

iOS fixes the names of the rows, so they read Date, Option and Number. Changing the date or the start lesson starts the schedule afresh.

**Choose another lesson.** In Medium and larger, tap the lesson at the top of the widget. A menu with all lessons opens. The one you choose starts that day, and if you don't choose another, the next lesson follows after 7 days (or your number of days per lesson). The Small size follows the lesson you chose in a larger one with the same settings.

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

Then run `python3 build.py`. It needs only Python 3, and writes `widget/widget.js` (64 KB at most) and the demo page, `docs/index.html`. The readable code is in `src/widget.js` and `src/demo.html`.

Found a mistake in a tone or a sentence? Please open an issue.

## Use your own copy of the book

If you own the book, or study from another text, you can put its exact lines in a widget for yourself.

1. Make a folder named `my-book` here and put one or more `.txt` files in it, in the format above. Number the lessons from 1.
2. Cut long sentences into lines of up to 17 characters, with at most 3 new words each. A lesson can have as many reading lines as it needs, 3 or more.
3. The English of a reading line can stay empty: `text with [words]||pinyin|meanings`. The Large size then shows the line before and the line after it instead.
4. Run `python3 build.py my-book my-out`. If the text is too long for one widget, you get several, such as `my-out/1-24` and `my-out/25-48`. Add each one as a widget of its own, and give the later ones a later start date.

Git ignores `my-book/` and `my-out/`, so that the text stays on your computer. Please don't upload text that belongs to a publisher.

## License

MIT, see `LICENSE`.
