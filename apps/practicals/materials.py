from pathlib import Path
from zipfile import BadZipFile, ZipFile

from django import forms
from django.conf import settings
from django.db import transaction

from .models import TaskMaterial


class MultipleInput(forms.ClearableFileInput):
    allow_multiple_selected = True


class MaterialField(forms.FileField):
    widget = MultipleInput(attrs={"accept": ".pdf,.docx,.xlsx,.csv,.txt"})

    def clean(self, data, initial=None):
        uploads = []
        for item in data or []:
            upload = super().clean(item)
            if upload.size > settings.EVIDENCE_FILE_MAX_BYTES:
                raise forms.ValidationError("Each file must be 20 MB or smaller.")
            ext = Path(upload.name).suffix.lower()
            try:
                if ext in (".docx", ".xlsx"):
                    part = "word/document.xml" if ext == ".docx" else "xl/workbook.xml"
                    with ZipFile(upload) as archive:
                        names = archive.namelist()
                        valid = (part in names and "[Content_Types].xml" in names
                                 and not any(n.lower().endswith("vbaproject.bin") for n in names))
                elif ext in (".csv", ".txt"):
                    valid = "\x00" not in upload.read().decode("utf-8")
                else:
                    valid = ext == ".pdf" and upload.read(5) == b"%PDF-"
            except (BadZipFile, UnicodeError, ValueError, OSError):
                valid = False
            finally:
                upload.seek(0)
            if not valid:
                raise forms.ValidationError("Use PDF, DOCX, XLSX or UTF-8 CSV/TXT files without macros.")
            uploads.append(upload)
        return uploads


def save_materials(task, cleaned):
    for material in cleaned.get("remove_materials", []):
        transaction.on_commit(lambda f=material.file: f.delete(save=False))
        material.delete()
    for upload in cleaned["files"]:
        TaskMaterial.objects.create(task=task, file=upload, size_bytes=upload.size, original_name=upload.name)
