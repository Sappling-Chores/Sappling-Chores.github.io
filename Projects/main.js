/**
 * main.js — Text-Based Projects List
 *
 * Reads the `projects` array from projects.js and renders each entry into
 * #projects-list using the same structure and styles as the homepage's
 * "Recent projects" section.
 */
(function () {
  "use strict";

  const list = document.getElementById("projects-list");
  if (!list || !Array.isArray(projects)) return;

  const fragment = document.createDocumentFragment();

  projects.forEach(function (project) {
    const li = document.createElement("li");
    li.className = "project-item";

    const link = document.createElement("a");
    link.className = "project-title-link";
    link.href = project.url || project.demoUrl || project.githubUrl || "#";
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    link.textContent = "[" + project.title + "]";

    const desc = document.createElement("span");
    desc.className = "project-desc";
    desc.textContent = "- " + project.description;

    li.appendChild(link);
    li.appendChild(desc);
    fragment.appendChild(li);
  });

  list.appendChild(fragment);
})();
