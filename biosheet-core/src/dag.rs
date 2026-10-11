//! Reactive Cell Dependency Directed Acyclic Graph (DAG) Engine
//!
//! Features:
//! 1. Cycle Detection (Prevents mutual deadlocks and infinite loops like A1 -> B1 -> A1).
//! 2. Topological Recalculation Order (Kahn's Algorithm).
//! 3. Dirty Subtree Invalidation (Only recalculates affected downstream dependents).
//! 4. Zero Tauri/Web dependencies (Pure decoupled Rust).

use std::collections::{HashMap, HashSet, VecDeque};
use thiserror::Error;

#[derive(Error, Debug, PartialEq)]
pub enum DagError {
    #[error("Cyclic dependency detected involving cell {0}")]
    CyclicDependency(String),
    #[error("Invalid cell coordinate: {0}")]
    InvalidCoordinate(String),
}

use serde::{Deserialize, Serialize};

/// Represents a 2D cell coordinate (e.g. "A1", "C25")
#[derive(Debug, Clone, Copy, PartialEq, Eq, Hash, PartialOrd, Ord, Serialize, Deserialize)]
pub struct CellCoord {
    pub col: u32,
    pub row: u32,
}

impl CellCoord {
    pub fn new(col: u32, row: u32) -> Self {
        Self { col, row }
    }

    /// Converts standard alphanumeric coordinate like "A1", "B20" into CellCoord
    pub fn from_a1(s: &str) -> Result<Self, DagError> {
        let s = s.trim().to_uppercase();
        let mut letters = String::new();
        let mut digits = String::new();

        for c in s.chars() {
            if c.is_ascii_alphabetic() {
                if !digits.is_empty() {
                    return Err(DagError::InvalidCoordinate(s));
                }
                letters.push(c);
            } else if c.is_ascii_digit() {
                digits.push(c);
            } else {
                return Err(DagError::InvalidCoordinate(s));
            }
        }

        if letters.is_empty() || digits.is_empty() {
            return Err(DagError::InvalidCoordinate(s));
        }

        let mut col: u32 = 0;
        for c in letters.chars() {
            col = col * 26 + (c as u32 - 'A' as u32 + 1);
        }
        col -= 1; // 0-indexed column

        let row: u32 = digits
            .parse::<u32>()
            .map_err(|_| DagError::InvalidCoordinate(s.clone()))?
            .checked_sub(1)
            .ok_or_else(|| DagError::InvalidCoordinate(s))?; // 0-indexed row

        Ok(Self { col, row })
    }

    /// Converts back to "A1" format
    pub fn to_a1(&self) -> String {
        let mut col_str = String::new();
        let mut temp_col = self.col + 1;
        while temp_col > 0 {
            let rem = ((temp_col - 1) % 26) as u8;
            col_str.push((b'A' + rem) as char);
            temp_col = (temp_col - 1) / 26;
        }
        let col_str: String = col_str.chars().rev().collect();
        format!("{}{}", col_str, self.row + 1)
    }

    /// Expands a rectangular bounding box from this coordinate to another into an exhaustive list of CellCoords
    pub fn expand_range_to(&self, other: &CellCoord) -> Vec<CellCoord> {
        let min_col = self.col.min(other.col);
        let max_col = self.col.max(other.col);
        let min_row = self.row.min(other.row);
        let max_row = self.row.max(other.row);
        let mut coords = Vec::with_capacity(((max_col - min_col + 1) * (max_row - min_row + 1)) as usize);
        for c in min_col..=max_col {
            for r in min_row..=max_row {
                coords.push(CellCoord::new(c, r));
            }
        }
        coords
    }
}

/// The Reactive Cell Dependency Graph
#[derive(Debug, Default)]
pub struct DependencyGraph {
    /// cell -> set of cells that this cell depends on (its dependencies / upstream parents)
    dependencies: HashMap<CellCoord, HashSet<CellCoord>>,
    /// cell -> set of cells that depend on this cell (its dependents / downstream children)
    dependents: HashMap<CellCoord, HashSet<CellCoord>>,
}

impl DependencyGraph {
    pub fn new() -> Self {
        Self::default()
    }

    /// Set dependencies for a target cell.
    /// If A1 = B1 + C1, then target = A1, deps = [B1, C1].
    /// Verifies that introducing these edges does NOT cause a cycle.
    pub fn set_dependencies(
        &mut self,
        target: CellCoord,
        deps: HashSet<CellCoord>,
    ) -> Result<(), DagError> {
        // First check for direct self-reference
        if deps.contains(&target) {
            return Err(DagError::CyclicDependency(target.to_a1()));
        }

        // Clean up previous dependency edges for target
        if let Some(old_deps) = self.dependencies.get(&target) {
            for old_dep in old_deps {
                if let Some(children) = self.dependents.get_mut(old_dep) {
                    children.remove(&target);
                }
            }
        }

        // Temporarily register new edges to check for reachability/cycles
        for dep in &deps {
            self.dependents
                .entry(dep.clone())
                .or_default()
                .insert(target.clone());
        }

        // Cycle check: can any child of target reach target itself?
        if self.can_reach(&target, &target) {
            // Rollback the change
            for dep in &deps {
                if let Some(children) = self.dependents.get_mut(dep) {
                    children.remove(&target);
                }
            }
            // Restore previous edges if any
            if let Some(old_deps) = self.dependencies.get(&target) {
                for old_dep in old_deps {
                    self.dependents.entry(old_dep.clone()).or_default().insert(target.clone());
                }
            }
            return Err(DagError::CyclicDependency(target.to_a1()));
        }

        // Commit valid dependencies
        self.dependencies.insert(target, deps);
        Ok(())
    }

    /// Check if 'from' can reach 'to' via dependents graph (Breadth-First Search)
    fn can_reach(&self, from: &CellCoord, to: &CellCoord) -> bool {
        let mut visited = HashSet::new();
        let mut queue = VecDeque::new();

        if let Some(children) = self.dependents.get(from) {
            for child in children {
                queue.push_back(child);
            }
        }

        while let Some(current) = queue.pop_front() {
            if current == to {
                return true;
            }
            if visited.insert(current.clone()) {
                if let Some(children) = self.dependents.get(current) {
                    for child in children {
                        if !visited.contains(child) {
                            queue.push_back(child);
                        }
                    }
                }
            }
        }
        false
    }

    /// Returns the exact topological evaluation order for all cells affected when 'changed_cell' changes.
    /// Only downstream cells that actually rely on 'changed_cell' are returned.
    pub fn get_evaluation_order(&self, changed_cell: &CellCoord) -> Vec<CellCoord> {
        let mut affected = HashSet::new();
        let mut queue = VecDeque::new();
        queue.push_back(changed_cell.clone());

        while let Some(curr) = queue.pop_front() {
            if let Some(children) = self.dependents.get(&curr) {
                for child in children {
                    if affected.insert(child.clone()) {
                        queue.push_back(child.clone());
                    }
                }
            }
        }

        if affected.is_empty() {
            return Vec::new();
        }

        // Perform Kahn's Topological Sort on the affected subgraph
        let mut in_degree: HashMap<CellCoord, usize> = HashMap::new();
        for node in &affected {
            in_degree.insert(node.clone(), 0);
        }

        for node in &affected {
            if let Some(deps) = self.dependencies.get(node) {
                for dep in deps {
                    if affected.contains(dep) {
                        *in_degree.get_mut(node).unwrap() += 1;
                    }
                }
            }
        }

        let mut ready: VecDeque<CellCoord> = in_degree
            .iter()
            .filter(|(_, &deg)| deg == 0)
            .map(|(node, _)| node.clone())
            .collect();

        let mut order = Vec::new();
        while let Some(node) = ready.pop_front() {
            order.push(node.clone());
            if let Some(children) = self.dependents.get(&node) {
                for child in children {
                    if affected.contains(child) {
                        if let Some(deg) = in_degree.get_mut(child) {
                            *deg -= 1;
                            if *deg == 0 {
                                ready.push_back(child.clone());
                            }
                        }
                    }
                }
            }
        }

        order
    }

    /// Returns topological evaluation order of all defined formula cells in the graph.
    pub fn topological_order(&self) -> Vec<CellCoord> {
        let all_targets: HashSet<CellCoord> = self.dependencies.keys().copied().collect();
        if all_targets.is_empty() {
            return Vec::new();
        }

        let mut in_degree: HashMap<CellCoord, usize> = HashMap::new();
        for &node in &all_targets {
            in_degree.insert(node, 0);
        }

        for &node in &all_targets {
            if let Some(deps) = self.dependencies.get(&node) {
                for dep in deps {
                    if all_targets.contains(dep) {
                        *in_degree.get_mut(&node).unwrap() += 1;
                    }
                }
            }
        }

        let mut ready: VecDeque<CellCoord> = in_degree
            .iter()
            .filter(|(_, &deg)| deg == 0)
            .map(|(&node, _)| node)
            .collect();

        let mut order = Vec::new();
        while let Some(node) = ready.pop_front() {
            order.push(node);
            if let Some(children) = self.dependents.get(&node) {
                for child in children {
                    if all_targets.contains(child) {
                        if let Some(deg) = in_degree.get_mut(child) {
                            *deg -= 1;
                            if *deg == 0 {
                                ready.push_back(*child);
                            }
                        }
                    }
                }
            }
        }

        order
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_coord_a1_conversion() {
        let c1 = CellCoord::from_a1("A1").unwrap();
        assert_eq!(c1.col, 0);
        assert_eq!(c1.row, 0);
        assert_eq!(c1.to_a1(), "A1");

        let c2 = CellCoord::from_a1("Z100").unwrap();
        assert_eq!(c2.col, 25);
        assert_eq!(c2.row, 99);
        assert_eq!(c2.to_a1(), "Z100");

        let c3 = CellCoord::from_a1("AA5").unwrap();
        assert_eq!(c3.col, 26);
        assert_eq!(c3.row, 4);
        assert_eq!(c3.to_a1(), "AA5");
    }

    #[test]
    fn test_direct_cycle_prevention() {
        let mut graph = DependencyGraph::new();
        let a1 = CellCoord::from_a1("A1").unwrap();

        // A1 depends on A1 -> Cycle!
        let mut deps = HashSet::new();
        deps.insert(a1.clone());
        let err = graph.set_dependencies(a1, deps).unwrap_err();
        assert_eq!(err, DagError::CyclicDependency("A1".to_string()));
    }

    #[test]
    fn test_indirect_cycle_prevention() {
        let mut graph = DependencyGraph::new();
        let a1 = CellCoord::from_a1("A1").unwrap();
        let b1 = CellCoord::from_a1("B1").unwrap();
        let c1 = CellCoord::from_a1("C1").unwrap();

        // B1 depends on A1
        let mut b_deps = HashSet::new();
        b_deps.insert(a1.clone());
        graph.set_dependencies(b1.clone(), b_deps).unwrap();

        // C1 depends on B1
        let mut c_deps = HashSet::new();
        c_deps.insert(b1.clone());
        graph.set_dependencies(c1.clone(), c_deps).unwrap();

        // A1 depends on C1 -> Cycle (A1 -> B1 -> C1 -> A1)!
        let mut a_deps = HashSet::new();
        a_deps.insert(c1);
        let err = graph.set_dependencies(a1, a_deps).unwrap_err();
        assert_eq!(err, DagError::CyclicDependency("A1".to_string()));
    }

    #[test]
    fn test_topological_evaluation_order() {
        let mut graph = DependencyGraph::new();
        let a1 = CellCoord::from_a1("A1").unwrap();
        let b1 = CellCoord::from_a1("B1").unwrap();
        let c1 = CellCoord::from_a1("C1").unwrap();

        // B1 depends on A1 (e.g. B1 = A1 * 2)
        let mut b_deps = HashSet::new();
        b_deps.insert(a1.clone());
        graph.set_dependencies(b1.clone(), b_deps).unwrap();

        // C1 depends on B1 (e.g. C1 = B1 + 10)
        let mut c_deps = HashSet::new();
        c_deps.insert(b1.clone());
        graph.set_dependencies(c1.clone(), c_deps).unwrap();

        // When A1 changes, evaluation order MUST be: [B1, C1]
        let order = graph.get_evaluation_order(&a1);
        assert_eq!(order, vec![b1, c1]);
    }
}
