# TQ Shreds — Data Model

The database is local SQLite. Keep the model normalized enough for reliable history and analytics without creating an enterprise schema.

## Core relationships
```text
Day
├── Workout
│   └── ExerciseEntry
│       └── WorkoutSet
├── Meal
│   └── MealItem
│       └── Food
├── WaterEntry
├── BodyweightEntry
└── Note
```

## Suggested tables
- `days`
- `workouts`
- `workout_exercises`
- `workout_sets`
- `exercises`
- `workout_templates`
- `workout_template_exercises`
- `foods`
- `meals`
- `meal_items`
- `water_entries`
- `bodyweight_entries`
- `notes`
- `goals`
- `notification_preferences`
- `app_preferences`

## WorkoutSet
Strength-oriented fields:
- id
- workout_exercise_id
- set_number
- weight_kg
- reps
- completed_at

Activity/cardio fields may be nullable:
- duration_seconds
- distance_meters

Do not create separate schemas for every exercise type unless real requirements justify it.

## Food
A food should support:
- canonical name
- serving basis
- calories
- protein_g
- carbs_g
- fat_g
- source type (built-in/custom/AI-estimated)
- optional confidence/notes for AI estimates

Meal items store the selected quantity so nutrition can be recalculated from the base serving.

## Backup data
Backup should use a versioned, portable format containing important user-created records and relevant preferences. Do not serialize SQLite implementation internals as the only backup format.

Include a schema/data version so future migrations can be handled deliberately.
