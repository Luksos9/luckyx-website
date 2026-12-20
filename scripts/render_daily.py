"""Build the daily quiz from the five public samples per course."""
from pathlib import Path
import html
import json
import re
import sys

ROOT = Path(__file__).resolve().parents[1]


def plain(markup):
    return html.unescape(re.sub(r'<[^>]+>', '', markup)).strip()


def samples(page):
    answers = json.loads(re.search(r'const answers\s*=\s*(\[.*?\]);', page)[1])
    for i in range(5):
        card = re.search(fr'data-tier="1"[^>]*id="qcard{i}">(.*?)</ul>', page, re.S)[1]
        question = plain(re.search(r'class="quiz-q-num">.*?</span>(.*?)</div>', card, re.S)[1])
        options = [[plain(text), html.unescape(exp)] for _, exp, text in re.findall(
            r"""<li class="quiz-opt" data-exp=(['"])(.*?)\1[^>]*>.*?</span><span>(.*?)</span></li>""", card, re.S)]
        key = answers[i] if isinstance(answers[i], list) else [answers[i]]
        if not question or len(options) != card.count('class="quiz-opt"') or not key or not all(0 <= n < len(options) for n in key):
            raise ValueError(f'Invalid public sample {i}')
        yield dict(question=question, options=options, correct=key)


if __name__ == '__main__':
    check = '--check' in sys.argv
    root = ROOT / 'data' / 'daily'
    if not check:
        root.mkdir(exist_ok=True)
    for course in sorted((ROOT / 'courses').glob('*.html')):
        for i, sample in enumerate(samples(course.read_text(encoding='utf-8'))):
            path = root / f'{course.stem}-{i}.json'
            data = json.dumps(sample, ensure_ascii=False, separators=(',', ':')) + '\n'
            if check:
                if not path.exists() or path.read_text(encoding='utf-8') != data:
                    sys.exit(f'Update {path.name}')
            else:
                path.write_text(data, encoding='utf-8', newline='\n')
