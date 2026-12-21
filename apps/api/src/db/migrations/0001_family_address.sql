-- The existing family and first setup both take the base address. Keep the original row in place.
ALTER TABLE families ADD COLUMN address_name text DEFAULT '' NOT NULL
    CONSTRAINT family_address_name CHECK(address_name = '' OR (
      typeof(address_name) = 'text' AND length(address_name) BETWEEN 1 AND 63
      AND instr(address_name, char(0)) = 0 AND address_name NOT GLOB '*[^a-z0-9-]*'
      AND address_name NOT LIKE '-%' AND address_name NOT LIKE '%-'
      AND address_name NOT IN ('www', 'api', 'admin')
    ));
--> statement-breakpoint
CREATE UNIQUE INDEX families_address_name_unique ON families (address_name);
