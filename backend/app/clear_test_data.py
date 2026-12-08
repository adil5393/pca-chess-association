"""Delete test accounts: every school user, with their school, players, player photos and
reset links. Admin and staff accounts are never touched. For development and testing only.

    python -m app.clear_test_data                  # all school accounts (asks to confirm)
    python -m app.clear_test_data --email a@b.com  # just one account
    python -m app.clear_test_data --yes            # skip the confirmation
"""
import argparse

from sqlalchemy import delete, func, select

from . import models, photos
from .database import SessionLocal


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--email", help="delete only this account")
    parser.add_argument("--yes", action="store_true", help="don't ask for confirmation")
    args = parser.parse_args()

    with SessionLocal() as db:
        query = select(models.User).where(models.User.role == models.ROLE_SCHOOL)
        if args.email:
            query = query.where(func.lower(models.User.email) == args.email.strip().lower())
        users = db.scalars(query).all()
        if not users:
            print("Nothing to delete." + (" (Only school accounts can be deleted here.)" if args.email else ""))
            return

        students = [s for u in users if u.school for s in u.school.students]
        print(f"About to delete {len(users)} account(s) and {len(students)} player(s):")
        for u in users:
            print(f"  {u.email}  {u.school.name if u.school else ''}")
        if not args.yes and input("Type 'yes' to continue: ").strip().lower() != "yes":
            print("Cancelled.")
            return

        photo_files = [s.photo_filename for s in students if s.photo_filename]
        # Schools, players and reset tokens go with the user (ON DELETE CASCADE).
        db.execute(delete(models.User).where(models.User.id.in_([u.id for u in users])))
        db.commit()
        for name in photo_files:
            photos.delete(name)
        print(f"Deleted {len(users)} account(s), {len(students)} player(s), {len(photo_files)} photo(s).")


if __name__ == "__main__":
    main()
