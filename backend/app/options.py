"""Fixed dropdown values, served to the frontend through /api/meta."""
BOARDS = ["CBSE", "ICSE", "UP Board", "Other"]
GENDERS = ["Boy", "Girl"]
# Pratapgarh district tehsils. Confirm the list with the association.
TEHSILS = ["Sadar", "Kunda", "Patti", "Lalganj", "Raniganj"]
CLASSES = ["I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X", "XI", "XII"]
CLASS_BANDS = {
    "I-III": ["I", "II", "III"],
    "IV-VI": ["IV", "V", "VI"],
    "VII-IX": ["VII", "VIII", "IX"],
    "X-XII": ["X", "XI", "XII"],
}
