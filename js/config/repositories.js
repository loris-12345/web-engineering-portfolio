/**
 * Maps the projects on this page to their public GitHub repositories.
 *
 * panelId:  the dialog tab panel ("Technologien") that shows the insights
 * owner, repo: the repository, identified uniquely by owner and name
 * label:    how the repository relates to the project (shown to visitors)
 *
 * Verified with the GitHub REST API on 12.12.2026:
 * - SafeSteps: loris-12345/safe-steps is a fork; the team's original
 *   repository is Gideon-py/safe-steps, so the insights use the original.
 * - AareBuddies and Social Cooking App have no public repository (concept
 *   and Figma prototype); their dialogs keep the static content only.
 */
export const PROJECT_REPOSITORIES = [
    {
        panelId: "safesteps-panel-tech",
        owner: "Gideon-py",
        repo: "safe-steps",
        label: "Team-Repository",
    },
    {
        panelId: "portfolio-panel-tech",
        owner: "loris-12345",
        repo: "web-engineering-portfolio",
        label: "Repository",
    },
];
