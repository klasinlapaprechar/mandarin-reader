# Mandarin Reader

A Claude widget for the iPhone and iPad Home Screen that teaches vocabulary from a 48-lesson intermediate Mandarin course, one lesson a week.

![The widget in four sizes](docs/preview.png)

| Days | What you do |
| --- | --- |
| 1–3 | Read short sentences with the new words in gold, then check those words |
| 4–5 | Flashcards: Chinese to English, then English to Chinese |
| 6–7 | Use the words in new situations: fill the gap, then say the whole sentence |

Words you mark **Again** come back later in the same day, and up to four weak words return on day 4 of later lessons.

## Which book it follows

The lesson order, topics and choice of words follow *A New China: An Intermediate Reader of Modern Chinese* (Princeton University Press). The page numbers in the widget point to that book.

**No text from the book is in this repository.** Every sentence, meaning and translation was newly written, and the sentences only retell each lesson in brief. For the full readings, get the book. This project is not connected with the authors or the publisher.

## Get the widget

You need iOS 26.4 or later and the current Claude app.

1. Download this repository as a ZIP (Code > Download ZIP).
2. In the Claude app, start a chat, attach `widget/widget.js` and `widget/widget.json`, and ask: *"Make this into my Home Screen widget, unchanged."*
3. Add "Widgets" from Claude to your Home Screen and choose Mandarin Reader.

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

Then run `python3 build.py`. It needs only Python 3 and writes `widget/widget.js`, which can be at most 64 KB.

Found a mistake in a tone or a sentence? Please open an issue.

## License

MIT, see `LICENSE`.
