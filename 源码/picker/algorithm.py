# Adapted from s7win99/cf-random-picker (MIT), Copyright (c) 2026 s7win99.
def problem_key(problem):
    return problem.get("contestId"), problem.get("index")

def match_problem(
    problem,
    rating_min=None,
    rating_max=None,
    tags=None,
    tag_mode="all"
):
    rating = problem.get("rating")

    if rating is None:
        return False

    if rating_min is not None and rating < rating_min:
        return False

    if rating_max is not None and rating > rating_max:
        return False

    if tags:
        problem_tags = set(problem.get("tags", []))
        required_tags = set(tags)

        if tag_mode == "all":
            return required_tags.issubset(problem_tags)

        if tag_mode == "any":
            return not problem_tags.isdisjoint(required_tags)

        raise ValueError("tag_mode 只能是 'all' 或 'any'")

    return True
