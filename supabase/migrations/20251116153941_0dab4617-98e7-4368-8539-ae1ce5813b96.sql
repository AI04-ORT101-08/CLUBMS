-- Add department_leader role to app_role enum
ALTER TYPE app_role ADD VALUE IF NOT EXISTS 'department_leader';