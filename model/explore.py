from pathlib import Path
import pandas as pd

for file in sorted(Path("data").glob("*.csv*")):
    df = pd.read_csv(file, low_memory=False)
    print(f"\n{file.name}: {len(df):,} rows")
    print(", ".join(df.columns))