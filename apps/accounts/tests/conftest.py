import pytest
from django.core.management import call_command


@pytest.fixture
def catalogue(db):
    call_command("import_atu_catalogue", apply=True)
