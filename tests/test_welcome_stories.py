import hashlib
from pathlib import Path
from collections import Counter
from django.conf import settings
from apps.core.welcome import welcome_stories

def test_reviewed_story_manifest_has_licensed_local_assets_and_complete_pairs():
    stories=welcome_stories();ids={s['id'] for s in stories}
    assert len(ids)==len(stories)
    assert set(Counter(s['category'] for s in stories))=={'ICE','BEV','FCEV','HEV','VD'}
    assert all(count>=2 for count in Counter(s['category'] for s in stories).values())
    for story in stories:
        assert story['title'] and story['summary'] and story['alt'] and story['creator']
        assert story['factSource'].startswith('https://') and story['imageSource'].startswith('https://commons.wikimedia.org/')
        assert story['imageLicenseUrl'].startswith('https://creativecommons.org/')
        assert story['fallbackId'] in ids and story['fallbackId']!=story['id']
        path=Path(settings.BASE_DIR)/'static'/story['imagePath']
        assert path.resolve().is_relative_to((Path(settings.BASE_DIR)/'static/images/welcome/photos').resolve())
        assert path.suffix=='.jpg' and hashlib.sha256(path.read_bytes()).hexdigest()==story['imageSha256']
