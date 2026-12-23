/* ATU academic choices and index guidance; the server validates every selection. */
(() => {
  const form = document.getElementById('registration-form');
  if (!form) return;
  const field = name => document.getElementById('id_' + name);
  const course = field('qualification'), index = field('index_number'), role = field('role');
  const faculty = field('faculty'), department = field('department'), programme = field('programme');
  const status = document.getElementById('registration-index-status');
  const programmeStatus = document.getElementById('registration-programme-status');
  const catalogue = JSON.parse(document.getElementById('registration-academic-catalogue').textContent);
  const suffixes = {HND: 'D', BTECH: 'B', MTECH: 'M'};
  let previous = course.value, derivedAward = false;
  index.closest('.atu-form-field').append(status);
  index.setAttribute('aria-describedby', ((index.getAttribute('aria-describedby') || '') + ' ' + status.id).trim());
  programme.closest('.atu-form-field').append(programmeStatus);
  programme.setAttribute('aria-describedby', ((programme.getAttribute('aria-describedby') || '') + ' ' + programmeStatus.id).trim());

  function replaceOptions(select, items, placeholder) {
    const selected = select.value;
    select.replaceChildren(new Option(placeholder, ''));
    for (const item of items) {
      const label = item.name + (item.aliases?.length ? ' — also listed as ' + item.aliases.join(', ') : '') +
        (item.department_confirmed === false ? ' (department confirmation needed)' : '');
      select.append(new Option(label, item.id));
    }
    if (items.some(item => item.id === selected)) select.value = selected;
  }

  function updateAcademics() {
    const student = role.value === 'STUDENT';
    replaceOptions(department, catalogue.departments.filter(d => d.faculty === faculty.value),
      faculty.value ? 'Select your department' : 'Select your faculty first');
    const hasDepartment = catalogue.departments.some(d => d.faculty === faculty.value);
    department.disabled = !hasDepartment;
    department.required = hasDepartment;
    department.closest('.atu-form-field').hidden = Boolean(faculty.value && !hasDepartment);
    const choices = catalogue.programmes.filter(p => p.faculty === faculty.value &&
      p.department === department.value && (!student || !course.value || p.qualification === course.value));
    replaceOptions(programme, choices, 'Select your programme');
    programme.disabled = !choices.length;
    programme.required = true;
    const staff = field('staff_id');
    staff.required = !student;
    staff.disabled = student;
    staff.closest('.atu-form-field').hidden = student;
    const submit = form.querySelector('button[type=submit]:not([name=retry])');
    if(submit)submit.disabled=!choices.length;
    programmeStatus.textContent = !faculty.value ? 'Choose a faculty or school.' :
      hasDepartment && !department.value ? 'Select the department first.' :
      !choices.length ? 'No confirmed match. Clear the course level to see all programmes in this department.' :
      programme.value ? 'Check your selection before submitting.' : choices.length+' verified programmes available.';
  }

  function updateIndex(courseChanged = false) {
    const student = role.value === 'STUDENT', suffix = suffixes[course.value];
    for (const control of [course, index]) {
      control.disabled = !student;
      control.required = student;
      control.closest('.atu-form-field').hidden = !student;
    }
    if (!student) { index.setCustomValidity(''); status.hidden = true; return; }
    status.hidden = false;
    const uppercase = index.value.replace(/[a-z]/g, c => c.toUpperCase());
    if (index.value !== uppercase) {
      const start = index.selectionStart, end = index.selectionEnd;
      index.value = uppercase; index.setSelectionRange(start, end);
    }
    if (courseChanged && suffix && /^[0-9]{8}[DBM]$/.test(index.value)) {
      index.value = index.value.slice(0, 8) + suffix;
      status.textContent = 'Course changed: your index ending is now ' + suffix + '. ';
    } else status.textContent = '';
    if(course.value && !suffix){
      index.placeholder='Academic index';
      index.pattern='[A-Z0-9]{9}';
      index.setCustomValidity('');
      status.textContent='Enter the nine letters and digits on your academic record.';
      return;
    }
    index.placeholder = suffix ? '01181429' + suffix : 'Select a course first';
    index.pattern = suffix ? '[0-9]{8}' + suffix : '[0-9]{8}[DBM]';
    const valid = suffix && new RegExp('^[0-9]{8}' + suffix + '$').test(index.value);
    index.setCustomValidity(index.value && !valid ? 'Use exactly 8 digits followed by ' + (suffix || 'the letter for your selected course') + '.' : '');
    status.textContent += (suffix ? course.value + ' uses 8 digits followed by ' + suffix + '. ' : 'Choose HND, BTECH or MTECH. ') + index.value.length + '/9 characters.';
  }
  course.addEventListener('change', () => { updateIndex(previous !== course.value); previous = course.value; derivedAward=false; updateAcademics(); });
  role.addEventListener('change', () => { updateIndex(); updateAcademics(); });
  for(const parent of [faculty,department])parent.addEventListener('change',()=>{
    if(derivedAward){course.value='';previous='';derivedAward=false;updateIndex();}
    updateAcademics();
  });
  programme.addEventListener('change', () => {
    const item=catalogue.programmes.find(p=>p.id===programme.value);
    if(item && role.value==='STUDENT'){ derivedAward=true;course.value=item.qualification;previous=course.value;updateIndex(); }
    updateAcademics();
  });
  index.addEventListener('input', () => updateIndex());
  updateIndex(); updateAcademics();
})();
