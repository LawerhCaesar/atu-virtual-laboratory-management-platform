(() => {
  const data = JSON.parse(document.getElementById('setup-catalogue').textContent);
  const [faculty, department, programme] = ['faculty', 'department', 'programme'].map((key) =>
    document.getElementById('id_' + key),
  );
  function replace(field, items) {
    const prior = field.value;
    field.replaceChildren(
      new Option('Select an option', ''),
      ...items.map((item) => new Option(item.name, item.id)),
    );
    if (items.some((item) => String(item.id) === prior)) field.value = prior;
  }
  function filter() {
    const departments = data.departments.filter((d) => String(d.faculty_id) === faculty.value);
    replace(department, departments);
    department.disabled = !departments.length;
    department.closest('.atu-form-field').hidden = !!faculty.value && !departments.length;
    const matches = data.programmes.filter((p) =>
      p.department_id ? String(p.department_id) === department.value : String(p.school_id) === faculty.value,
    );
    replace(programme, matches);
    document.getElementById('catalogue-status').textContent = matches.length
      ? matches.length + ' matching programmes.'
      : 'Choose the school or department. If unavailable, defer for review.';
  }
  faculty.onchange = department.onchange = filter;
  filter();
})();
