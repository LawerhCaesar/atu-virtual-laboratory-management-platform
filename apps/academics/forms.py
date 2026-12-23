from django import forms

from apps.accounts.models import User

from .models import AcademicProfile, Course, CourseOffering


class AcademicSetupForm(forms.ModelForm):
    class Meta:
        model = AcademicProfile
        fields = ("faculty", "department", "programme", "student_or_staff_id")

    reason = forms.CharField(required=False, max_length=300, label="Reason for verified correction")

    def __init__(self, *args, user, correction=False, **kwargs):
        if "instance" not in kwargs:
            kwargs["instance"] = getattr(user, "academic_profile", None)
        super().__init__(*args, **kwargs)
        self.user = user
        self.correction = correction
        self.fields["reason"].required = correction
        self.fields["department"].required = False
        from .catalogue import available_catalogue
        options = available_catalogue()["programmes"]
        for name, key in (("programme","pk"),("department","department_pk"),("faculty","faculty_pk")):
            field = self.fields[name]
            field.queryset = field.queryset.filter(pk__in=[p[key] for p in options])
        if user.registration_academics.get("staff_id"):
            self.initial.setdefault("student_or_staff_id", user.registration_academics["staff_id"])
        if correction:
            self.fields["student_or_staff_id"].disabled = True
        self.fields["programme"].label_from_instance = lambda programme: (
            programme.name if not programme.award or programme.award.casefold() in programme.name.casefold()
            else f"{programme.name} · {programme.award}"
        )
        from .catalogue import requested_structure_initial
        for key, value in requested_structure_initial(user).items():
            self.initial.setdefault(key, value)
        self.initial.update({key: value for key, value in user.onboarding_draft.items() if key in self.fields})
        if user.index_number:
            self.initial.setdefault("student_or_staff_id", user.index_number)
            self.fields["student_or_staff_id"].help_text = "Use the index number supplied at registration: " + user.index_number
        self.fields["programme"].required = True
        self.fields["programme"].error_messages["required"] = "A programme is required."

    def clean(self):
        cleaned = super().clean()
        faculty = cleaned.get("faculty")
        department = cleaned.get("department")
        programme = cleaned.get("programme")
        if self.user.index_number:
            entered = str(cleaned.get("student_or_staff_id") or "").strip().upper()
            if entered != self.user.index_number:
                self.add_error("student_or_staff_id", "Use the registered index number: " + self.user.index_number)
            else:
                cleaned["student_or_staff_id"] = entered
        if faculty and department and department.faculty_id != faculty.pk:
            self.add_error("department", "Select a department within the chosen faculty.")
        if programme and self.user.qualification and programme.award and programme.award != {"TECH":"TECHNICIAN","DIP":"DIPLOMA"}.get(self.user.qualification,self.user.qualification):
            self.add_error("programme", "Choose a programme matching the registered award.")
        if programme and not department and (programme.department_id or programme.school_id != getattr(faculty,"pk",None)):
            self.add_error("department", "Choose the matching department or school.")
        if not self.correction and self.user.registration_academics.get("award") and not cleaned.get("reason"):
            from .catalogue import requested_structure_initial
            expected = requested_structure_initial(self.user)
            if not expected or any(getattr(cleaned.get(k),"pk",None)!=v for k,v in expected.items()) or cleaned.get("student_or_staff_id") != (self.user.index_number or self.user.registration_academics.get("staff_id")):
                self.add_error("reason","Record why these details differ from the application.")
        if department and programme and programme.department_id != department.pk:
            self.add_error("programme", "Select a programme within the chosen department.")
        if self.user.role == self.user.Role.STUDENT and not programme:
            self.add_error("programme", "A programme is required for a student.")
        return cleaned


class CourseForm(forms.ModelForm):
    class Meta:
        model = Course
        fields = ("department", "code", "title", "credit_hours", "is_active")

    def clean_code(self):
        return self.cleaned_data["code"].strip().upper()


class CourseOfferingForm(forms.ModelForm):
    class Meta:
        model = CourseOffering
        fields = ("course", "programme", "academic_year", "semester", "is_active")


class OfferingAccessForm(forms.Form):
    lecturers = forms.ModelMultipleChoiceField(
        queryset=User.objects.none(),
        required=False,
        widget=forms.CheckboxSelectMultiple,
    )
    students = forms.ModelMultipleChoiceField(
        queryset=User.objects.none(),
        required=False,
        widget=forms.CheckboxSelectMultiple,
    )

    def __init__(self, *args, offering, **kwargs):
        super().__init__(*args, **kwargs)
        self.offering = offering
        self.fields["lecturers"].queryset = User.objects.filter(
            role=User.Role.LECTURER,
            approval_status=User.ApprovalStatus.ACTIVE,
            academic_profile__department=offering.programme.department,
        ).order_by("full_name")
        self.fields["students"].queryset = User.objects.filter(
            role=User.Role.STUDENT,
            approval_status=User.ApprovalStatus.ACTIVE,
            academic_profile__programme=offering.programme,
        ).order_by("full_name")
        if not self.is_bound:
            self.initial["lecturers"] = offering.teaching_assignments.filter(
                is_active=True
            ).values_list("lecturer_id", flat=True)
            self.initial["students"] = offering.enrollments.filter(is_active=True).values_list(
                "student_id", flat=True
            )
