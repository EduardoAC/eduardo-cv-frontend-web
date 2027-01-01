// The contract between the Resume page's button and the lazily loaded city.
export interface MatrixExperienceProps {
  // Leaves the mode: goes Back when the button added the history entry, or removes the parameter.
  onExit: () => void;
}
