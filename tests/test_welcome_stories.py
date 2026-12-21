import hashlib
from pathlib import Path
from collections import Counter
from django.conf import settings
from apps.core.welcome import welcome_stories, welcome_overviews

def test_reviewed_story_manifest_has_licensed_local_assets_and_complete_pairs():
    stories=welcome_stories();ids={s['id'] for s in stories}
    assert len(ids)==len(stories)
    counts=Counter(s['category'] for s in stories)
    assert set(counts)=={'ICE','BEV','FCEV','HEV','VD'}
    assert all(count>=6 for count in counts.values())
    for story in [*stories,*welcome_overviews().values()]:
        assert story['title'] and story['summary'] and story['alt'] and story['creator']
        assert story['factSource'].startswith('https://')
        if story['imageType'].startswith('AI'):
            assert 'AI' in story['creator'] and 'not an OEM' in story['alt']
        else:
            assert story['imageSource'].startswith('https://commons.wikimedia.org/')
            assert story['imageLicenseUrl'].startswith('https://creativecommons.org/')
        assert story['fallbackId'] in ids and story['fallbackId']!=story['id']
        for variant in story['variants']:
            path=Path(settings.BASE_DIR)/'static'/variant['path']
            assert path.resolve().is_relative_to((Path(settings.BASE_DIR)/'static/images/welcome/refined').resolve())
            assert path.suffix=='.webp' and hashlib.sha256(path.read_bytes()).hexdigest()==variant['sha256']
            assert variant['width']<=story['sourceDimensions'][0]
    overviews=welcome_overviews()
    assert len({s['imagePath'] for s in overviews.values()})==5
    assert 'ABS' in overviews['VD']['summary']
